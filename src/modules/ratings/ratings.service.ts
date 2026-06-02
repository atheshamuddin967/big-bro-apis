import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, Prisma, RatingToType, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { CreateRatingDto } from './dto/create-rating.dto';

export interface RatingActor {
  id: string;
  role: UserRole;
}

@Injectable()
export class RatingsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(actor: RatingActor, dto: CreateRatingDto) {
    const comment = dto.comment?.trim();

    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
      select: {
        id: true,
        userId: true,
        status: true,
        requestedCompanyId: true,
        assignments: {
          select: {
            guardId: true,
            guard: { select: { userId: true, companyId: true } },
          },
        },
      },
    });

    if (!booking) {
      throw new NotFoundException({
        errorCode: 'BOOKING_NOT_FOUND',
        message: 'Booking not found',
      });
    }
    if (booking.status !== BookingStatus.COMPLETED) {
      throw new ForbiddenException({
        errorCode: 'RATING_BOOKING_NOT_COMPLETED',
        message: 'Ratings are only allowed after completion',
      });
    }

    this.assertAllowedTarget(actor, booking, dto);

    const existing = await this.prisma.rating.findFirst({
      where: {
        bookingId: dto.bookingId,
        fromUserId: actor.id,
        toType: dto.toType,
      },
      select: { id: true },
    });
    if (existing) {
      throw this.ratingExists();
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const rating = await tx.rating.create({
          data: {
            bookingId: dto.bookingId,
            fromUserId: actor.id,
            toType: dto.toType,
            toId: dto.toId,
            stars: dto.stars,
            ...(comment ? { comment } : {}),
          },
          select: { id: true },
        });

        await this.recomputeAggregate(tx, dto.toType, dto.toId);
        return { ratingId: rating.id };
      });
    } catch (error) {
      if (this.isUniqueConstraintError(error)) {
        throw this.ratingExists();
      }
      throw error;
    }
  }

  private assertAllowedTarget(
    actor: RatingActor,
    booking: {
      userId: string;
      requestedCompanyId: string | null;
      assignments: Array<{
        guardId: string;
        guard: { userId: string; companyId: string };
      }>;
    },
    dto: CreateRatingDto,
  ) {
    if (actor.role === UserRole.USER && booking.userId === actor.id) {
      if (
        dto.toType === RatingToType.GUARD &&
        booking.assignments.some(
          (assignment) => assignment.guardId === dto.toId,
        )
      ) {
        return;
      }
      if (
        dto.toType === RatingToType.COMPANY &&
        (booking.requestedCompanyId === dto.toId ||
          booking.assignments.some(
            (assignment) => assignment.guard.companyId === dto.toId,
          ))
      ) {
        return;
      }
    }

    if (
      actor.role === UserRole.GUARD &&
      dto.toType === RatingToType.USER &&
      dto.toId === booking.userId &&
      booking.assignments.some(
        (assignment) => assignment.guard.userId === actor.id,
      )
    ) {
      return;
    }

    throw new ForbiddenException({
      errorCode: 'RATING_TARGET_NOT_ALLOWED',
      message: 'This rating target is not allowed for the booking',
    });
  }

  private async recomputeAggregate(
    tx: Pick<Prisma.TransactionClient, 'rating' | 'guard' | 'company' | 'user'>,
    toType: RatingToType,
    toId: string,
  ) {
    const aggregate = await tx.rating.aggregate({
      where: { toType, toId },
      _avg: { stars: true },
    });
    const average = Math.round((aggregate._avg.stars ?? 0) * 100) / 100;

    if (toType === RatingToType.GUARD) {
      await tx.guard.update({
        where: { id: toId },
        data: { avgRating: average },
      });
      return;
    }
    if (toType === RatingToType.COMPANY) {
      await tx.company.update({
        where: { id: toId },
        data: { rating: average },
      });
      return;
    }
    if (toType === RatingToType.USER) {
      await tx.user.update({
        where: { id: toId },
        data: { avgRating: average },
      });
      return;
    }

    throw new BadRequestException({
      errorCode: 'RATING_INVALID_TARGET',
      message: 'Invalid rating target',
    });
  }

  private ratingExists() {
    return new ConflictException({
      errorCode: 'RATING_EXISTS',
      message: 'Rating already exists for this booking and target type',
    });
  }

  private isUniqueConstraintError(error: unknown) {
    return (
      (error instanceof Prisma.PrismaClientKnownRequestError ||
        (typeof error === 'object' && error !== null && 'code' in error)) &&
      (error as { code?: string }).code === 'P2002'
    );
  }
}
