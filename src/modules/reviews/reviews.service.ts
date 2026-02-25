import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../users/prisma.service';
import { CreateReviewDto, UpdateReviewDto } from './dto/review.dto';

@Injectable()
export class ReviewsService {
  constructor(private prisma: PrismaService) {}

  /**
   * Create a new review
   */
  async create(userId: string, dto: CreateReviewDto) {
    // Check if booking exists
    const booking = await this.prisma.booking.findUnique({
      where: { id: dto.bookingId },
    });

    if (!booking) {
      throw new NotFoundException('Booking not found');
    }

    // Check if booking belongs to user
    if (booking.userId !== userId) {
      throw new ForbiddenException('You can only review your own bookings');
    }

    // Check if booking is completed
    if (booking.status !== 'COMPLETED') {
      throw new BadRequestException('You can only review completed bookings');
    }

    // Check if review already exists
    const existingReview = await this.prisma.review.findUnique({
      where: { bookingId: dto.bookingId },
    });

    if (existingReview) {
      throw new BadRequestException('Review already exists for this booking');
    }

    // Create review
    const review = await this.prisma.review.create({
      data: {
        rating: dto.rating,
        comment: dto.comment,
        userId,
        bookingId: dto.bookingId,
        companyId: dto.companyId,
      },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
      },
    });

    // Update company rating
    await this.updateCompanyRating(dto.companyId);

    return review;
  }

  /**
   * Get all reviews with filters
   */
  async findAll(params: {
    bookingId?: string;
    companyId?: string;
    userId?: string;
  }) {
    const where: any = {};

    if (params.bookingId) where.bookingId = params.bookingId;
    if (params.companyId) where.companyId = params.companyId;
    if (params.userId) where.userId = params.userId;

    return this.prisma.review.findMany({
      where,
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
        booking: {
          select: {
            id: true,
            scheduledDate: true,
            totalAmount: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * Get review by ID
   */
  async findOne(id: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
          },
        },
        booking: true,
      },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    return review;
  }

  /**
   * Update review
   */
  async update(id: string, userId: string, dto: UpdateReviewDto) {
    const review = await this.prisma.review.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.userId !== userId) {
      throw new ForbiddenException('You can only update your own reviews');
    }

    const updated = await this.prisma.review.update({
      where: { id },
      data: dto,
    });

    // Update company rating
    await this.updateCompanyRating(review.companyId);

    return updated;
  }

  /**
   * Delete review
   */
  async remove(id: string, userId: string) {
    const review = await this.prisma.review.findUnique({
      where: { id },
    });

    if (!review) {
      throw new NotFoundException('Review not found');
    }

    if (review.userId !== userId) {
      throw new ForbiddenException('You can only delete your own reviews');
    }

    await this.prisma.review.delete({
      where: { id },
    });

    // Update company rating
    await this.updateCompanyRating(review.companyId);

    return { message: 'Review deleted successfully' };
  }

  /**
   * Get company reviews
   */
  async getCompanyReviews(companyId: string, page = 1, limit = 10) {
    const [reviews, total] = await Promise.all([
      this.prisma.review.findMany({
        where: { companyId },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              avatarUrl: true,
            },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.review.count({ where: { companyId } }),
    ]);

    return {
      data: reviews,
      total,
      page,
      limit,
    };
  }

  /**
   * Update company average rating
   */
  private async updateCompanyRating(companyId: string) {
    const reviews = await this.prisma.review.findMany({
      where: { companyId },
    });

    const avgRating =
      reviews.length > 0
        ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        : 0;

    await this.prisma.company.update({
      where: { id: companyId },
      data: {
        rating: Math.round(avgRating * 10) / 10, // Round to 1 decimal
        reviewCount: reviews.length,
      },
    });
  }
}
