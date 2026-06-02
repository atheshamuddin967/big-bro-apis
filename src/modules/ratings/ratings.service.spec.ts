import { ConflictException, ForbiddenException } from '@nestjs/common';
import { BookingStatus, RatingToType, UserRole } from '@prisma/client';
import { RatingsService } from './ratings.service';

describe('RatingsService', () => {
  function harness() {
    const booking = {
      id: 'booking-1',
      userId: 'user-1',
      status: BookingStatus.COMPLETED,
      requestedCompanyId: 'company-1',
      assignments: [
        {
          guardId: 'guard-1',
          guard: { userId: 'guard-user-1', companyId: 'company-1' },
        },
      ],
    };
    const tx = {
      rating: {
        create: jest.fn().mockResolvedValue({ id: 'rating-1' }),
        aggregate: jest.fn().mockResolvedValue({ _avg: { stars: 4.5 } }),
      },
      guard: { update: jest.fn().mockResolvedValue({}) },
      company: { update: jest.fn().mockResolvedValue({}) },
      user: { update: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      booking: { findUnique: jest.fn().mockResolvedValue(booking) },
      rating: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((callback) => callback(tx)),
    };
    return {
      service: new RatingsService(prisma as any),
      prisma,
      tx,
    };
  }

  it('creates a completed-booking guard rating and recomputes guard average', async () => {
    const { service, tx } = harness();

    await expect(
      service.create(
        { id: 'user-1', role: UserRole.USER },
        {
          bookingId: 'booking-1',
          toType: RatingToType.GUARD,
          toId: 'guard-1',
          stars: 5,
          comment: '  Sharp arrival  ',
        },
      ),
    ).resolves.toEqual({ ratingId: 'rating-1' });
    expect(tx.rating.create).toHaveBeenCalledWith({
      data: {
        bookingId: 'booking-1',
        fromUserId: 'user-1',
        toType: RatingToType.GUARD,
        toId: 'guard-1',
        stars: 5,
        comment: 'Sharp arrival',
      },
      select: { id: true },
    });
    expect(tx.rating.aggregate).toHaveBeenCalledWith({
      where: { toType: RatingToType.GUARD, toId: 'guard-1' },
      _avg: { stars: true },
    });
    expect(tx.guard.update).toHaveBeenCalledWith({
      where: { id: 'guard-1' },
      data: { avgRating: 4.5 },
    });
  });

  it('allows the assigned guard to rate the booking user', async () => {
    const { service, tx } = harness();

    await expect(
      service.create(
        { id: 'guard-user-1', role: UserRole.GUARD },
        {
          bookingId: 'booking-1',
          toType: RatingToType.USER,
          toId: 'user-1',
          stars: 4,
        },
      ),
    ).resolves.toEqual({ ratingId: 'rating-1' });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { avgRating: 4.5 },
    });
  });

  it('rejects duplicate ratings with RATING_EXISTS', async () => {
    const { service, prisma, tx } = harness();
    prisma.rating.findFirst.mockResolvedValueOnce({ id: 'rating-existing' });

    await expect(
      service.create(
        { id: 'user-1', role: UserRole.USER },
        {
          bookingId: 'booking-1',
          toType: RatingToType.GUARD,
          toId: 'guard-1',
          stars: 5,
        },
      ),
    ).rejects.toMatchObject({
      response: { errorCode: 'RATING_EXISTS' },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.rating.create).not.toHaveBeenCalled();
  });

  it('rejects ratings before booking completion', async () => {
    const { service, prisma } = harness();
    prisma.booking.findUnique.mockResolvedValueOnce({
      id: 'booking-1',
      userId: 'user-1',
      status: BookingStatus.IN_PROGRESS,
      requestedCompanyId: 'company-1',
      assignments: [],
    });

    await expect(
      service.create(
        { id: 'user-1', role: UserRole.USER },
        {
          bookingId: 'booking-1',
          toType: RatingToType.COMPANY,
          toId: 'company-1',
          stars: 5,
        },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects invalid target type for the actor/booking pair', async () => {
    const { service } = harness();

    await expect(
      service.create(
        { id: 'user-1', role: UserRole.USER },
        {
          bookingId: 'booking-1',
          toType: RatingToType.USER,
          toId: 'user-1',
          stars: 5,
        },
      ),
    ).rejects.toMatchObject({
      response: { errorCode: 'RATING_TARGET_NOT_ALLOWED' },
    });
  });

  it('maps unique races to RATING_EXISTS', async () => {
    const { service, prisma, tx } = harness();
    tx.rating.create.mockRejectedValueOnce(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );

    await expect(
      service.create(
        { id: 'user-1', role: UserRole.USER },
        {
          bookingId: 'booking-1',
          toType: RatingToType.GUARD,
          toId: 'guard-1',
          stars: 5,
        },
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).toHaveBeenCalled();
  });
});
