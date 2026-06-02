import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { RealtimeService } from '../../common/realtime/realtime.service';

const CHAT_ACTIVE_STATUSES: BookingStatus[] = [
  BookingStatus.ACCEPTED,
  BookingStatus.VEHICLE_ASSIGNED,
  BookingStatus.ON_WAY,
  BookingStatus.IN_PROGRESS,
];

export interface ChatActor {
  id: string;
  role: UserRole;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly realtime: RealtimeService,
  ) {}

  async history(
    actor: ChatActor,
    bookingId: string,
    options: { before?: string; limit?: number },
  ) {
    await this.assertParticipant(actor, bookingId);
    const limit = Math.min(Math.max(options.limit ?? 30, 1), 100);
    const beforeMessage = options.before
      ? await this.prisma.message.findFirst({
          where: { id: options.before, bookingId },
          select: { sentAt: true },
        })
      : null;

    const messages = await this.prisma.message.findMany({
      where: {
        bookingId,
        ...(beforeMessage ? { sentAt: { lt: beforeMessage.sentAt } } : {}),
      },
      take: limit + 1,
      orderBy: { sentAt: 'desc' },
      include: { sender: { select: { role: true } } },
    });

    const page = messages.slice(0, limit).reverse();
    return {
      messages: page.map((message) => this.toContractMessage(message)),
      hasMore: messages.length > limit,
    };
  }

  async send(actor: ChatActor, bookingId: string, content: string) {
    const normalized = content.trim();
    if (!normalized || normalized.length > 2000) {
      throw new BadRequestException({
        errorCode: 'CHAT_INVALID_CONTENT',
        message: 'Message content must be between 1 and 2000 characters',
      });
    }

    const booking = await this.assertParticipant(actor, bookingId);
    if (!CHAT_ACTIVE_STATUSES.includes(booking.status)) {
      throw new ForbiddenException({
        errorCode: 'CHAT_BOOKING_NOT_ACTIVE',
        message: 'Chat is closed for this booking',
      });
    }

    const message = await this.prisma.message.create({
      data: {
        bookingId,
        senderUserId: actor.id,
        content: normalized,
      },
      include: { sender: { select: { role: true } } },
    });
    const payload = this.toContractMessage(message);
    this.realtime.emit(`booking:${bookingId}`, 'chat.message', payload);
    return { message: payload };
  }

  async markRead(actor: ChatActor, bookingId: string, upTo: string) {
    await this.assertParticipant(actor, bookingId);
    const marker = await this.prisma.message.findFirst({
      where: { id: upTo, bookingId },
      select: { sentAt: true },
    });
    if (!marker) {
      throw new NotFoundException({
        errorCode: 'MESSAGE_NOT_FOUND',
        message: 'Message not found',
      });
    }
    await this.prisma.message.updateMany({
      where: {
        bookingId,
        senderUserId: { not: actor.id },
        sentAt: { lte: marker.sentAt },
        readAt: null,
      },
      data: { readAt: new Date() },
    });
    return { ok: true };
  }

  private async assertParticipant(actor: ChatActor, bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      select: {
        id: true,
        userId: true,
        status: true,
        requestedCompanyId: true,
        assignments: {
          select: {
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
    if (actor.role === UserRole.PLATFORM_ADMIN) return booking;
    if (actor.role === UserRole.USER && booking.userId === actor.id)
      return booking;
    if (
      actor.role === UserRole.GUARD &&
      booking.assignments.some(
        (assignment) => assignment.guard.userId === actor.id,
      )
    ) {
      return booking;
    }
    if (actor.role === UserRole.COMPANY_ADMIN) {
      const admin = await this.prisma.companyAdminUser.findUnique({
        where: { userId: actor.id },
        select: { companyId: true },
      });
      if (
        admin &&
        (booking.requestedCompanyId === admin.companyId ||
          booking.assignments.some(
            (assignment) => assignment.guard.companyId === admin.companyId,
          ))
      ) {
        return booking;
      }
    }
    throw new ForbiddenException({
      errorCode: 'FORBIDDEN_NOT_PARTICIPANT',
      message: "You're not on this booking",
    });
  }

  private toContractMessage(message: {
    id: string;
    bookingId: string;
    senderUserId: string;
    content: string;
    sentAt: Date;
    readAt: Date | null;
    sender: { role: UserRole };
  }) {
    return {
      id: message.id,
      bookingId: message.bookingId,
      senderUserId: message.senderUserId,
      senderRole: message.sender.role === UserRole.GUARD ? 'GUARD' : 'USER',
      content: message.content,
      sentAt: message.sentAt.toISOString(),
      readAt: message.readAt?.toISOString() ?? null,
    };
  }
}
