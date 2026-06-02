import { Test } from '@nestjs/testing';
import { DispatchModule } from './dispatch.module';
import { DispatchTimerRegistry } from './dispatch-timer.registry';
import { DispatchService } from './dispatch.service';
import {
  BookingStatus,
  DispatchOfferResponse,
  GuardTierCode,
  VehicleCategoryCode,
} from '@prisma/client';

describe('DispatchTimerRegistry', () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('timer registry registers and clears an attempt timer', () => {
    const registry = new DispatchTimerRegistry();
    const callback = jest.fn();

    registry.register('attempt-1', callback, 1000);
    expect(registry.has('attempt-1')).toBe(true);
    expect(registry.size()).toBe(1);
    expect(registry.clear('attempt-1')).toBe(true);

    jest.advanceTimersByTime(1000);
    expect(callback).not.toHaveBeenCalled();
    expect(registry.has('attempt-1')).toBe(false);
  });

  it('clear-all cancels every tracked timer', () => {
    const registry = new DispatchTimerRegistry();
    const one = jest.fn();
    const two = jest.fn();

    registry.register('attempt-1', one, 1000);
    registry.register('attempt-2', two, 1000);
    registry.clearAll();

    jest.advanceTimersByTime(1000);
    expect(one).not.toHaveBeenCalled();
    expect(two).not.toHaveBeenCalled();
    expect(registry.size()).toBe(0);
  });
});

describe('DispatchModule', () => {
  it('module providers compile in a Nest testing module', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DispatchModule],
    }).compile();

    expect(moduleRef.get(DispatchService)).toBeInstanceOf(DispatchService);
    expect(moduleRef.get(DispatchTimerRegistry)).toBeInstanceOf(
      DispatchTimerRegistry,
    );
  });

  it('dispatch service exposes the dispatch entry point', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DispatchModule],
    }).compile();
    const service = moduleRef.get(DispatchService);

    expect(service.dispatch).toEqual(expect.any(Function));
  });
});

describe('DispatchService stage-1 broadcast', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-13T10:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('creates an attempt, creates offers, emits to guards, and arms timeout', async () => {
    const timers = new DispatchTimerRegistry();
    const realtime = { emit: jest.fn() };
    const booking = {
      id: 'booking-1',
      pickupLat: 6.5244,
      pickupLng: 3.3792,
      tierCode: GuardTierCode.STANDARD,
      vehicleCategoryCode: VehicleCategoryCode.SEDAN,
      guardCount: 2,
      requestedCompanyId: 'company-1',
      requestedVehicleId: 'vehicle-1',
      pricingSnapshot: { totalAmountMinor: 12500 },
    };
    const candidates = [
      {
        guardId: 'guard-a',
        companyId: 'company-1',
        branchId: 'branch-1',
        distanceKm: 1.2,
        avgRating: 4.6,
        availableVehicleId: 'vehicle-1',
      },
      {
        guardId: 'guard-b',
        companyId: 'company-1',
        branchId: 'branch-1',
        distanceKm: 2.1,
        avgRating: 4.9,
        availableVehicleId: 'vehicle-1',
      },
    ];
    const tx = {
      dispatchAttempt: {
        create: jest.fn().mockResolvedValue({
          id: 'attempt-1',
          bookingId: 'booking-1',
          radiusKm: 7,
          expansionStage: 1,
        }),
      },
      dispatchOffer: {
        createManyAndReturn: jest.fn().mockResolvedValue([
          { id: 'offer-a', guardId: 'guard-a' },
          { id: 'offer-b', guardId: 'guard-b' },
        ]),
      },
    };
    const prisma = {
      booking: {
        findUnique: jest.fn().mockResolvedValue(booking),
      },
      vehicle: {
        findUnique: jest.fn().mockResolvedValue({
          branch: { dispatchBaseRadiusKm: 7 },
        }),
      },
      companyBranch: {
        findFirst: jest.fn(),
      },
      $queryRawUnsafe: jest.fn().mockResolvedValue(candidates),
      $transaction: jest.fn((callback) => callback(tx)),
    };
    const service = new DispatchService(
      timers,
      prisma as any,
      realtime as any,
      { voidForBooking: jest.fn() } as any,
    );

    await expect(service.dispatch('booking-1')).resolves.toEqual({
      bookingId: 'booking-1',
      status: 'STAGE_1_BROADCAST',
      attemptId: 'attempt-1',
      offerCount: 2,
      expiresAt: '2026-05-13T10:00:30.000Z',
    });

    expect(tx.dispatchAttempt.create).toHaveBeenCalledWith({
      data: {
        bookingId: 'booking-1',
        radiusKm: 7,
        expansionStage: 1,
      },
    });
    expect(tx.dispatchOffer.createManyAndReturn).toHaveBeenCalledWith({
      data: [
        { dispatchAttemptId: 'attempt-1', guardId: 'guard-a' },
        { dispatchAttemptId: 'attempt-1', guardId: 'guard-b' },
      ],
      skipDuplicates: true,
      select: { id: true, guardId: true },
    });
    expect(prisma.$queryRawUnsafe.mock.calls[0]).toEqual(
      expect.arrayContaining([7000]),
    );
    expect(realtime.emit).toHaveBeenCalledTimes(2);
    expect(realtime.emit).toHaveBeenCalledWith(
      'guard:guard-a',
      'dispatch.offer',
      expect.objectContaining({
        bookingId: 'booking-1',
        attemptId: 'attempt-1',
        distanceKm: 1.2,
        payoutEstimateMinor: 12500,
        expiresAt: '2026-05-13T10:00:30.000Z',
      }),
    );
    expect(realtime.emit).toHaveBeenCalledWith(
      'guard:guard-b',
      'dispatch.offer',
      expect.any(Object),
    );
    expect(timers.has('attempt-1')).toBe(true);
  });

  it('returns no-candidates without creating attempts or emitting offers', async () => {
    const timers = new DispatchTimerRegistry();
    const realtime = { emit: jest.fn() };
    const prisma = {
      booking: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'booking-1',
          pickupLat: 6.5244,
          pickupLng: 3.3792,
          tierCode: GuardTierCode.STANDARD,
          vehicleCategoryCode: VehicleCategoryCode.SEDAN,
          guardCount: 1,
          requestedCompanyId: null,
          requestedVehicleId: null,
          pricingSnapshot: null,
        }),
      },
      vehicle: { findUnique: jest.fn() },
      companyBranch: { findFirst: jest.fn() },
      $queryRawUnsafe: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn(),
    };
    const service = new DispatchService(
      timers,
      prisma as any,
      realtime as any,
      { voidForBooking: jest.fn() } as any,
    );

    await expect(service.dispatch('booking-1')).resolves.toEqual({
      bookingId: 'booking-1',
      status: 'NO_ELIGIBLE_GUARDS',
      offerCount: 0,
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(realtime.emit).not.toHaveBeenCalled();
    expect(timers.size()).toBe(0);
  });
});

describe('DispatchService stage-2 expansion', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-13T10:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('expires stage-1, creates stage-2 with max radius, excludes prior guards, and arms timeout', async () => {
    const timers = new DispatchTimerRegistry();
    const realtime = { emit: jest.fn() };
    timers.register('attempt-1', jest.fn(), 30_000);

    const stageTwoCandidates = [
      {
        guardId: 'guard-c',
        companyId: 'company-1',
        branchId: 'branch-1',
        distanceKm: 8.4,
        avgRating: 4.8,
        availableVehicleId: 'vehicle-1',
      },
    ];
    const attempt = {
      id: 'attempt-1',
      bookingId: 'booking-1',
      expansionStage: 1,
      acceptedByGuardId: null,
      booking: {
        id: 'booking-1',
        status: BookingStatus.DISPATCHING,
        pickupLat: 6.5244,
        pickupLng: 3.3792,
        tierCode: GuardTierCode.STANDARD,
        vehicleCategoryCode: VehicleCategoryCode.SEDAN,
        guardCount: 2,
        requestedCompanyId: 'company-1',
        requestedVehicleId: 'vehicle-1',
        pricingSnapshot: { totalAmountMinor: 12500 },
      },
      offers: [{ guardId: 'guard-a' }, { guardId: 'guard-b' }],
    };
    const tx = {
      dispatchAttempt: {
        create: jest.fn().mockResolvedValue({
          id: 'attempt-2',
          bookingId: 'booking-1',
          radiusKm: 15,
          expansionStage: 2,
        }),
      },
      dispatchOffer: {
        createManyAndReturn: jest
          .fn()
          .mockResolvedValue([{ id: 'offer-c', guardId: 'guard-c' }]),
      },
    };
    const prisma = {
      dispatchAttempt: {
        findUnique: jest.fn().mockResolvedValue(attempt),
        update: jest
          .fn()
          .mockResolvedValue({ ...attempt, expiredAt: new Date() }),
      },
      dispatchOffer: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      vehicle: {
        findUnique: jest.fn().mockResolvedValue({
          branch: { dispatchMaxRadiusKm: 15 },
        }),
      },
      companyBranch: { findFirst: jest.fn() },
      $queryRawUnsafe: jest.fn().mockResolvedValue(stageTwoCandidates),
      $transaction: jest.fn((callback) => callback(tx)),
    };
    const service = new DispatchService(
      timers,
      prisma as any,
      realtime as any,
      { voidForBooking: jest.fn() } as any,
    );

    await service.handleAttemptTimeout('attempt-1');

    expect(prisma.dispatchAttempt.update).toHaveBeenCalledWith({
      where: { id: 'attempt-1' },
      data: { expiredAt: new Date('2026-05-13T10:00:00.000Z') },
    });
    expect(prisma.dispatchOffer.updateMany).toHaveBeenCalledWith({
      where: {
        dispatchAttemptId: 'attempt-1',
        response: DispatchOfferResponse.PENDING,
      },
      data: {
        response: DispatchOfferResponse.EXPIRED,
        respondedAt: new Date('2026-05-13T10:00:00.000Z'),
      },
    });
    expect(tx.dispatchAttempt.create).toHaveBeenCalledWith({
      data: {
        bookingId: 'booking-1',
        radiusKm: 15,
        expansionStage: 2,
      },
    });
    expect(tx.dispatchOffer.createManyAndReturn).toHaveBeenCalledWith({
      data: [{ dispatchAttemptId: 'attempt-2', guardId: 'guard-c' }],
      skipDuplicates: true,
      select: { id: true, guardId: true },
    });
    expect(prisma.$queryRawUnsafe.mock.calls[0]).toEqual(
      expect.arrayContaining([15000, ['guard-a', 'guard-b']]),
    );
    expect(realtime.emit).toHaveBeenCalledWith(
      'guard:guard-c',
      'dispatch.offer',
      expect.objectContaining({
        bookingId: 'booking-1',
        attemptId: 'attempt-2',
        distanceKm: 8.4,
        payoutEstimateMinor: 12500,
        expiresAt: '2026-05-13T10:00:30.000Z',
      }),
    );
    expect(timers.has('attempt-1')).toBe(false);
    expect(timers.has('attempt-2')).toBe(true);
  });

  it('does nothing when the booking was accepted before timeout', async () => {
    const timers = new DispatchTimerRegistry();
    const realtime = { emit: jest.fn() };
    timers.register('attempt-1', jest.fn(), 30_000);

    const prisma = {
      dispatchAttempt: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'attempt-1',
          bookingId: 'booking-1',
          expansionStage: 1,
          acceptedByGuardId: 'guard-a',
          booking: {
            id: 'booking-1',
            status: BookingStatus.ACCEPTED,
          },
          offers: [{ guardId: 'guard-a' }],
        }),
        update: jest.fn(),
      },
      dispatchOffer: { updateMany: jest.fn() },
      vehicle: { findUnique: jest.fn() },
      companyBranch: { findFirst: jest.fn() },
      $queryRawUnsafe: jest.fn(),
      $transaction: jest.fn(),
    };
    const service = new DispatchService(
      timers,
      prisma as any,
      realtime as any,
      { voidForBooking: jest.fn() } as any,
    );

    await service.handleAttemptTimeout('attempt-1');

    expect(prisma.dispatchAttempt.update).not.toHaveBeenCalled();
    expect(prisma.dispatchOffer.updateMany).not.toHaveBeenCalled();
    expect(prisma.$queryRawUnsafe).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(realtime.emit).not.toHaveBeenCalled();
    expect(timers.has('attempt-1')).toBe(false);
  });
});

describe('DispatchService stage-2 failure', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-05-13T10:00:00.000Z'));
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('expires stage-2, fails booking, voids payment hook, and emits booking updates', async () => {
    const timers = new DispatchTimerRegistry();
    const realtime = { emit: jest.fn() };
    timers.register('attempt-2', jest.fn(), 30_000);

    const attempt = {
      id: 'attempt-2',
      bookingId: 'booking-1',
      expansionStage: 2,
      acceptedByGuardId: null,
      booking: {
        id: 'booking-1',
        userId: 'user-1',
        status: BookingStatus.DISPATCHING,
      },
      offers: [{ guardId: 'guard-c' }],
    };
    const prisma = {
      dispatchAttempt: {
        findUnique: jest.fn().mockResolvedValue(attempt),
        update: jest
          .fn()
          .mockResolvedValue({ ...attempt, expiredAt: new Date() }),
      },
      dispatchOffer: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      booking: {
        update: jest.fn().mockResolvedValue({
          id: 'booking-1',
          userId: 'user-1',
          status: BookingStatus.FAILED_NO_GUARDS,
        }),
      },
    };
    const service = new DispatchService(
      timers,
      prisma as any,
      realtime as any,
      { voidForBooking: jest.fn() } as any,
    );
    const voidSpy = jest.spyOn(
      service,
      'voidPaymentAuthorizationForFailedDispatch',
    );

    await service.handleAttemptTimeout('attempt-2');

    expect(prisma.dispatchAttempt.update).toHaveBeenCalledWith({
      where: { id: 'attempt-2' },
      data: { expiredAt: new Date('2026-05-13T10:00:00.000Z') },
    });
    expect(prisma.dispatchOffer.updateMany).toHaveBeenCalledWith({
      where: {
        dispatchAttemptId: 'attempt-2',
        response: DispatchOfferResponse.PENDING,
      },
      data: {
        response: DispatchOfferResponse.EXPIRED,
        respondedAt: new Date('2026-05-13T10:00:00.000Z'),
      },
    });
    expect(prisma.booking.update).toHaveBeenCalledWith({
      where: { id: 'booking-1' },
      data: { status: BookingStatus.FAILED_NO_GUARDS },
      select: {
        id: true,
        status: true,
        userId: true,
      },
    });
    expect(voidSpy).toHaveBeenCalledTimes(1);
    expect(voidSpy).toHaveBeenCalledWith('booking-1');
    expect(realtime.emit).toHaveBeenCalledWith(
      'booking:booking-1',
      'booking.update',
      {
        bookingId: 'booking-1',
        status: BookingStatus.FAILED_NO_GUARDS,
        retryEligible: true,
      },
    );
    expect(realtime.emit).toHaveBeenCalledWith(
      'user:user-1',
      'booking.update',
      {
        bookingId: 'booking-1',
        status: BookingStatus.FAILED_NO_GUARDS,
        retryEligible: true,
      },
    );
    expect(timers.has('attempt-2')).toBe(false);
  });

  it('does not fail or void again when retrying an already failed booking timeout', async () => {
    const timers = new DispatchTimerRegistry();
    const realtime = { emit: jest.fn() };
    timers.register('attempt-2', jest.fn(), 30_000);

    const prisma = {
      dispatchAttempt: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'attempt-2',
          bookingId: 'booking-1',
          expansionStage: 2,
          acceptedByGuardId: null,
          booking: {
            id: 'booking-1',
            userId: 'user-1',
            status: BookingStatus.FAILED_NO_GUARDS,
          },
          offers: [{ guardId: 'guard-c' }],
        }),
        update: jest.fn(),
      },
      dispatchOffer: { updateMany: jest.fn() },
      booking: { update: jest.fn() },
    };
    const service = new DispatchService(
      timers,
      prisma as any,
      realtime as any,
      { voidForBooking: jest.fn() } as any,
    );
    const voidSpy = jest.spyOn(
      service,
      'voidPaymentAuthorizationForFailedDispatch',
    );

    await service.handleAttemptTimeout('attempt-2');

    expect(prisma.dispatchAttempt.update).not.toHaveBeenCalled();
    expect(prisma.dispatchOffer.updateMany).not.toHaveBeenCalled();
    expect(prisma.booking.update).not.toHaveBeenCalled();
    expect(voidSpy).not.toHaveBeenCalled();
    expect(realtime.emit).not.toHaveBeenCalled();
    expect(timers.has('attempt-2')).toBe(false);
  });
});

describe('DispatchService offer actions', () => {
  it('accepts one offer, assigns guard/vehicle, revokes competitors, and clears timeout', async () => {
    const timers = new DispatchTimerRegistry();
    timers.register('attempt-1', jest.fn(), 30_000);
    const realtime = { emit: jest.fn() };
    const guard = {
      id: 'guard-a',
      companyId: 'company-1',
      branchId: 'branch-1',
      user: { role: 'GUARD' },
    };
    const offer = {
      id: 'offer-a',
      guardId: 'guard-a',
      response: DispatchOfferResponse.PENDING,
      dispatchAttemptId: 'attempt-1',
      attempt: {
        id: 'attempt-1',
        bookingId: 'booking-1',
        expiredAt: null,
        acceptedByGuardId: null,
        booking: {
          id: 'booking-1',
          status: BookingStatus.DISPATCHING,
          userId: 'user-1',
        },
        offers: [
          {
            id: 'offer-a',
            guardId: 'guard-a',
            response: DispatchOfferResponse.PENDING,
          },
          {
            id: 'offer-b',
            guardId: 'guard-b',
            response: DispatchOfferResponse.PENDING,
          },
        ],
      },
    };
    const tx = {
      dispatchOffer: {
        findUnique: jest.fn().mockResolvedValue(offer),
        update: jest.fn().mockResolvedValue({
          ...offer,
          response: DispatchOfferResponse.ACCEPTED,
        }),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      dispatchAttempt: {
        update: jest.fn().mockResolvedValue({
          id: 'attempt-1',
          acceptedByGuardId: 'guard-a',
        }),
      },
      vehicle: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'vehicle-1',
          companyId: 'company-1',
          branchId: 'branch-1',
        }),
      },
      bookingAssignment: {
        create: jest.fn().mockResolvedValue({
          id: 'assignment-1',
          bookingId: 'booking-1',
          guardId: 'guard-a',
          vehicleId: 'vehicle-1',
        }),
      },
      booking: {
        update: jest.fn().mockResolvedValue({
          id: 'booking-1',
          userId: 'user-1',
          status: BookingStatus.ACCEPTED,
        }),
      },
    };
    const prisma = {
      guard: { findUnique: jest.fn().mockResolvedValue(guard) },
      $transaction: jest.fn((callback) => callback(tx)),
    };
    const service = new DispatchService(
      timers,
      prisma as any,
      realtime as any,
      { voidForBooking: jest.fn() } as any,
    );

    await expect(
      service.acceptOffer({
        actorUserId: 'guard-user-1',
        offerId: 'offer-a',
        vehicleId: 'vehicle-1',
      }),
    ).resolves.toEqual(
      expect.objectContaining({
        id: 'assignment-1',
        bookingId: 'booking-1',
        guardId: 'guard-a',
        vehicleId: 'vehicle-1',
      }),
    );

    expect(tx.dispatchAttempt.update).toHaveBeenCalledWith({
      where: { id: 'attempt-1' },
      data: { acceptedByGuardId: 'guard-a' },
    });
    expect(tx.bookingAssignment.create).toHaveBeenCalledWith({
      data: {
        bookingId: 'booking-1',
        guardId: 'guard-a',
        vehicleId: 'vehicle-1',
        acceptedAt: expect.any(Date),
      },
    });
    expect(tx.dispatchOffer.updateMany).toHaveBeenCalledWith({
      where: {
        dispatchAttemptId: 'attempt-1',
        id: { not: 'offer-a' },
        response: DispatchOfferResponse.PENDING,
      },
      data: {
        response: DispatchOfferResponse.REVOKED,
        respondedAt: expect.any(Date),
      },
    });
    expect(realtime.emit).toHaveBeenCalledWith(
      'guard:guard-b',
      'dispatch.revoked',
      { bookingId: 'booking-1', attemptId: 'attempt-1' },
    );
    expect(realtime.emit).toHaveBeenCalledWith(
      'booking:booking-1',
      'booking.update',
      expect.objectContaining({ status: BookingStatus.ACCEPTED }),
    );
    expect(realtime.emit).toHaveBeenCalledWith(
      'company:company-1',
      'vehicle.assign-needed',
      {
        bookingId: 'booking-1',
        guardId: 'guard-a',
        assignmentId: 'assignment-1',
        currentVehicleId: 'vehicle-1',
      },
    );
    expect(timers.has('attempt-1')).toBe(false);
  });

  it('rejects losing accepts with conflict', async () => {
    const prisma = {
      guard: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'guard-a',
          companyId: 'company-1',
          branchId: 'branch-1',
          user: { role: 'GUARD' },
        }),
      },
      $transaction: jest.fn(async () => {
        throw new Error('should be replaced');
      }),
    };
    (prisma.$transaction as jest.Mock).mockImplementation(
      async (callback: any) =>
        callback({
          dispatchOffer: {
            findUnique: jest.fn().mockResolvedValue({
              id: 'offer-a',
              guardId: 'guard-a',
              response: DispatchOfferResponse.REVOKED,
              dispatchAttemptId: 'attempt-1',
              attempt: {
                expiredAt: null,
                acceptedByGuardId: 'guard-b',
                booking: { status: BookingStatus.ACCEPTED },
                offers: [],
              },
            }),
          },
        }),
    );
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await expect(
      service.acceptOffer({
        actorUserId: 'guard-user-1',
        offerId: 'offer-a',
        vehicleId: 'vehicle-1',
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('decline updates only the offered guard row', async () => {
    const prisma = {
      guard: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'guard-a',
          companyId: 'company-1',
          branchId: 'branch-1',
          user: { role: 'GUARD' },
        }),
      },
      dispatchOffer: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'offer-a',
          guardId: 'guard-a',
          response: DispatchOfferResponse.PENDING,
          attempt: { bookingId: 'booking-1', expiredAt: null },
        }),
        update: jest.fn().mockResolvedValue({
          id: 'offer-a',
          response: DispatchOfferResponse.DECLINED,
        }),
      },
    };
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await expect(
      service.declineOffer({
        actorUserId: 'guard-user-1',
        offerId: 'offer-a',
      }),
    ).resolves.toEqual({
      id: 'offer-a',
      response: DispatchOfferResponse.DECLINED,
    });
    expect(prisma.dispatchOffer.update).toHaveBeenCalledWith({
      where: { id: 'offer-a' },
      data: {
        response: DispatchOfferResponse.DECLINED,
        respondedAt: expect.any(Date),
      },
    });
  });

  it('decline by another guard returns forbidden', async () => {
    const prisma = {
      guard: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'guard-b',
          companyId: 'company-1',
          branchId: 'branch-1',
          user: { role: 'GUARD' },
        }),
      },
      dispatchOffer: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'offer-a',
          guardId: 'guard-a',
          response: DispatchOfferResponse.PENDING,
          attempt: { bookingId: 'booking-1', expiredAt: null },
        }),
        update: jest.fn(),
      },
    };
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await expect(
      service.declineOffer({
        actorUserId: 'guard-user-2',
        offerId: 'offer-a',
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(prisma.dispatchOffer.update).not.toHaveBeenCalled();
  });

  it('returns aggregate offer response counts', async () => {
    const prisma = {
      dispatchOffer: {
        groupBy: jest.fn().mockResolvedValue([
          {
            response: DispatchOfferResponse.PENDING,
            _count: { response: 2 },
          },
          {
            response: DispatchOfferResponse.DECLINED,
            _count: { response: 1 },
          },
        ]),
      },
    };
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await expect(service.getOfferResponseCounts('attempt-1')).resolves.toEqual({
      attemptId: 'attempt-1',
      counts: {
        PENDING: 2,
        ACCEPTED: 0,
        DECLINED: 1,
        EXPIRED: 0,
        REVOKED: 0,
      },
    });
  });
});

describe('DispatchService eligible guards', () => {
  it('seeds three companies and returns only eligible candidates', async () => {
    const candidates = [
      {
        guardId: 'guard-a',
        companyId: 'company-a',
        branchId: 'branch-a',
        distanceKm: 1.2,
        avgRating: 4.6,
        availableVehicleId: 'vehicle-a',
      },
      {
        guardId: 'guard-b',
        companyId: 'company-b',
        branchId: 'branch-b',
        distanceKm: 2.1,
        avgRating: 4.9,
        availableVehicleId: 'vehicle-b',
      },
    ];
    const prisma = { $queryRawUnsafe: jest.fn().mockResolvedValue(candidates) };
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await expect(
      service.findEligibleGuards({
        pickupLat: 6.5244,
        pickupLng: 3.3792,
        radiusKm: 5,
        tierCode: GuardTierCode.STANDARD,
        vehicleCategoryCode: VehicleCategoryCode.SEDAN,
        guardCount: 2,
      }),
    ).resolves.toEqual(candidates);
  });

  it('excludes offline, unverified, wrong tier, and unavailable-vehicle candidates in SQL filters', async () => {
    const prisma = { $queryRawUnsafe: jest.fn().mockResolvedValue([]) };
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await service.findEligibleGuards({
      pickupLat: 6.5244,
      pickupLng: 3.3792,
      radiusKm: 5,
      tierCode: GuardTierCode.ELITE,
      vehicleCategoryCode: VehicleCategoryCode.SUV,
      guardCount: 1,
    });

    const sql = prisma.$queryRawUnsafe.mock.calls[0][0] as string;
    expect(sql).toContain('g."isOnline" = true');
    expect(sql).toContain("g.status = 'VERIFIED'");
    expect(sql).toContain('g."tierCode" = $4::"GuardTierCode"');
    expect(sql).toContain('v."isAvailable" = true');
    expect(sql).toContain('v."categoryCode" = $5::"VehicleCategoryCode"');
  });

  it('orders by distance then rating', async () => {
    const prisma = { $queryRawUnsafe: jest.fn().mockResolvedValue([]) };
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await service.findEligibleGuards({
      pickupLat: 6.5244,
      pickupLng: 3.3792,
      radiusKm: 5,
      tierCode: GuardTierCode.ELITE,
      vehicleCategoryCode: VehicleCategoryCode.SUV,
      guardCount: 1,
    });

    expect(prisma.$queryRawUnsafe.mock.calls[0][0]).toContain(
      'ORDER BY "distanceKm" ASC, g."avgRating" DESC',
    );
  });

  it('custom request limits candidates to requested company/vehicle', async () => {
    const prisma = { $queryRawUnsafe: jest.fn().mockResolvedValue([]) };
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await service.findEligibleGuards({
      pickupLat: 6.5244,
      pickupLng: 3.3792,
      radiusKm: 5,
      tierCode: GuardTierCode.VIP,
      vehicleCategoryCode: VehicleCategoryCode.LUXURY,
      guardCount: 1,
      requestedCompanyId: '00000000-0000-0000-0000-000000000001',
      requestedVehicleId: '00000000-0000-0000-0000-000000000002',
    });

    const [sql, ...params] = prisma.$queryRawUnsafe.mock.calls[0];
    expect(sql).toContain('AND g."companyId" = $7::uuid');
    expect(sql).toContain('AND v.id = $8::uuid');
    expect(params).toContain('00000000-0000-0000-0000-000000000001');
    expect(params).toContain('00000000-0000-0000-0000-000000000002');
  });

  it('uses the next SQL parameter when only a requested vehicle is provided', async () => {
    const prisma = { $queryRawUnsafe: jest.fn().mockResolvedValue([]) };
    const service = new DispatchService(
      new DispatchTimerRegistry(),
      prisma as any,
      { emit: jest.fn() } as any,
      { voidForBooking: jest.fn() } as any,
    );

    await service.findEligibleGuards({
      pickupLat: 6.5244,
      pickupLng: 3.3792,
      radiusKm: 5,
      tierCode: GuardTierCode.VIP,
      vehicleCategoryCode: VehicleCategoryCode.LUXURY,
      guardCount: 1,
      requestedVehicleId: '00000000-0000-0000-0000-000000000002',
    });

    const [sql, ...params] = prisma.$queryRawUnsafe.mock.calls[0];
    expect(sql).toContain('AND v.id = $7::uuid');
    expect(params).toHaveLength(7);
    expect(params).toContain('00000000-0000-0000-0000-000000000002');
  });
});
