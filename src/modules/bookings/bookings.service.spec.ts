import { BadRequestException, HttpException } from '@nestjs/common';
import {
  BookingStatus,
  GuardTierCode,
  PaymentGateway,
  PaymentStatus,
  UserRole,
  VehicleCategoryCode,
} from '@prisma/client';
import { BookingsService } from './bookings.service';

describe('BookingsService', () => {
  const quoteDto = {
    tierCode: GuardTierCode.STANDARD,
    vehicleCategoryCode: VehicleCategoryCode.SEDAN,
    pickupLat: 6.5244,
    pickupLng: 3.3792,
    dropoffLat: 6.6018,
    dropoffLng: 3.3515,
    durationMin: 60,
    regionCode: 'NG-LA',
    scheduledFor: new Date('2026-05-13T10:00:00.000Z'),
    guardCount: 1,
    vehicleCount: 1,
  };

  it('quote endpoint - returns deterministic snapshot for fixed inputs', async () => {
    const pricing = {
      quote: jest.fn().mockResolvedValue({
        marketplaceAvgHourlyRateMinor: 150_000,
        surgeMultiplierBps: 10000,
        distanceKm: 8.1,
        baseAmountMinor: 150_000,
        surgeAmountMinor: 0,
        platformFeeMinor: 22_500,
        taxMinor: 12_938,
        totalAmountMinor: 185_438,
        capturedAmountMinor: 0,
        currency: 'NGN',
        breakdown: [],
      }),
    };
    const service = new BookingsService(
      pricing as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await expect(service.quote(quoteDto)).resolves.toMatchObject({
      totalAmountMinor: 185_438,
      currency: 'NGN',
    });
    expect(pricing.quote).toHaveBeenCalledWith(quoteDto);
  });

  it('quote endpoint - rejects invalid pickup/dropoff coordinates', async () => {
    const pricing = {
      quote: jest.fn().mockRejectedValue(new BadRequestException()),
    };
    const service = new BookingsService(
      pricing as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await expect(
      service.quote({ ...quoteDto, pickupLat: 999 }),
    ).rejects.toThrow(BadRequestException);
  });

  it('quote endpoint - has no booking/payment side effects', async () => {
    const pricing = {
      quote: jest.fn().mockResolvedValue({ totalAmountMinor: 1 }),
    };
    const service = new BookingsService(
      pricing as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );

    await service.quote(quoteDto);

    expect(pricing.quote).toHaveBeenCalledTimes(1);
    expect(Object.keys(pricing)).toEqual(['quote']);
  });

  it('assign vehicle before ON_WAY persists and emits user/guard updates', async () => {
    const pricing = { quote: jest.fn() };
    const realtime = { emit: jest.fn() };
    const prisma = {
      bookingAssignment: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assignment-1',
          bookingId: 'booking-1',
          guard: { id: 'guard-1', companyId: 'company-1' },
          booking: {
            id: 'booking-1',
            status: BookingStatus.ACCEPTED,
            userId: 'user-1',
          },
        }),
        update: jest.fn().mockResolvedValue({
          id: 'assignment-1',
          bookingId: 'booking-1',
          guardId: 'guard-1',
          vehicleId: 'vehicle-2',
          guard: { id: 'guard-1' },
          vehicle: { id: 'vehicle-2' },
          booking: {
            id: 'booking-1',
            status: BookingStatus.ACCEPTED,
            userId: 'user-1',
          },
        }),
      },
      companyAdminUser: {
        findUnique: jest.fn().mockResolvedValue({ companyId: 'company-1' }),
      },
      vehicle: {
        findFirst: jest.fn().mockResolvedValue({ id: 'vehicle-2' }),
      },
      booking: {
        update: jest.fn().mockResolvedValue({
          id: 'booking-1',
          status: BookingStatus.VEHICLE_ASSIGNED,
        }),
      },
    };
    const service = new BookingsService(
      pricing as any,
      prisma as any,
      realtime as any,
      {} as any,
      {} as any,
    );

    await expect(
      service.assignVehicle(
        { id: 'admin-1', role: UserRole.COMPANY_ADMIN },
        'booking-1',
        { vehicleId: 'vehicle-2' },
      ),
    ).resolves.toEqual(expect.objectContaining({ vehicleId: 'vehicle-2' }));

    expect(prisma.bookingAssignment.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'assignment-1' },
        data: { vehicleId: 'vehicle-2' },
      }),
    );
    expect(prisma.booking.update).toHaveBeenCalledWith({
      where: { id: 'booking-1' },
      data: { status: BookingStatus.VEHICLE_ASSIGNED },
    });
    expect(realtime.emit).toHaveBeenCalledWith(
      'guard:guard-1',
      'booking.update',
      expect.objectContaining({ vehicleId: 'vehicle-2' }),
    );
    expect(realtime.emit).toHaveBeenCalledWith(
      'user:user-1',
      'booking.update',
      expect.objectContaining({ vehicleId: 'vehicle-2' }),
    );
  });

  it('assign vehicle after ON_WAY returns bad request', async () => {
    const prisma = {
      bookingAssignment: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'assignment-1',
          guard: { id: 'guard-1', companyId: 'company-1' },
          booking: {
            id: 'booking-1',
            status: BookingStatus.ON_WAY,
            userId: 'user-1',
          },
        }),
        update: jest.fn(),
      },
    };
    const service = new BookingsService(
      {} as any,
      prisma as any,
      { emit: jest.fn() } as any,
      {} as any,
      {} as any,
    );

    await expect(
      service.assignVehicle(
        { id: 'admin-1', role: UserRole.COMPANY_ADMIN },
        'booking-1',
        { vehicleId: 'vehicle-2' },
      ),
    ).rejects.toThrow(BadRequestException);
    expect(prisma.bookingAssignment.update).not.toHaveBeenCalled();
  });
});

describe('BookingsService.create', () => {
  const baseDto = {
    tierCode: GuardTierCode.STANDARD,
    vehicleCategoryCode: VehicleCategoryCode.SEDAN,
    pickupLat: 6.5244,
    pickupLng: 3.3792,
    dropoffLat: 6.6018,
    dropoffLng: 3.3515,
    durationMin: 60,
    regionCode: 'NG-LA',
    scheduledFor: new Date('2026-05-13T10:00:00.000Z'),
    guardCount: 1,
    vehicleCount: 1,
    paymentMethodToken: 'mock_pm_success',
  };

  const snapshot = {
    marketplaceAvgHourlyRateMinor: 150_000,
    surgeMultiplierBps: 10000,
    distanceKm: 8.1,
    baseAmountMinor: 150_000,
    surgeAmountMinor: 0,
    platformFeeMinor: 22_500,
    taxMinor: 12_938,
    totalAmountMinor: 185_438,
    capturedAmountMinor: 0,
    currency: 'NGN',
    breakdown: [],
  };

  function buildHarness(overrides?: { authStatus?: PaymentStatus }) {
    const pricing = { quote: jest.fn().mockResolvedValue(snapshot) };
    const realtime = { emit: jest.fn() };
    const payments = {
      authorize: jest.fn().mockResolvedValue({
        gateway: PaymentGateway.MOCK,
        status: overrides?.authStatus ?? PaymentStatus.AUTHORIZED,
        intentId: 'mock_auth_1',
        reference: 'mock_auth_1',
        metadata: {},
      }),
      buildAuthorizationData: jest.fn((input: any, result: any) => ({
        bookingId: input.bookingId,
        gateway: result.gateway,
        authIntentId: result.intentId,
        paymentMethodToken: input.paymentMethodToken,
        authAmountMinor: input.amountMinor,
        currency: input.currency,
        status: result.status,
      })),
    };
    const dispatchService = {
      dispatch: jest.fn().mockResolvedValue(undefined),
    };
    const tx = {
      booking: {
        create: jest
          .fn()
          .mockImplementation((args: any) =>
            Promise.resolve({ id: args.data.id, ...args.data }),
          ),
      },
      bookingStop: { createMany: jest.fn().mockResolvedValue({ count: 0 }) },
      bookingPricingSnapshot: { create: jest.fn().mockResolvedValue({}) },
      payment: {
        create: jest
          .fn()
          .mockImplementation((args: any) =>
            Promise.resolve({ id: 'pay-1', ...args.data }),
          ),
      },
    };
    const prisma = {
      $transaction: jest.fn((cb: any) => cb(tx)),
    };
    const service = new BookingsService(
      pricing as any,
      prisma as any,
      realtime as any,
      payments as any,
      dispatchService as any,
    );
    return { service, pricing, payments, dispatchService, prisma, tx };
  }

  it('successful create writes booking, snapshot, payment and triggers dispatch', async () => {
    const { service, payments, dispatchService, tx } = buildHarness();

    const result = await service.create({ id: 'user-1' }, baseDto as any);

    expect(payments.authorize).toHaveBeenCalledTimes(1);
    expect(tx.booking.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 'user-1',
        status: BookingStatus.DISPATCHING,
        pickupLat: 6.5244,
      }),
    });
    expect(tx.bookingPricingSnapshot.create).toHaveBeenCalledTimes(1);
    expect(tx.payment.create).toHaveBeenCalledTimes(1);
    await new Promise((r) => setImmediate(r));
    expect(dispatchService.dispatch).toHaveBeenCalledWith(result.booking.id);
  });

  it('failed payment auth returns 402 and persists nothing', async () => {
    const { service, prisma, dispatchService } = buildHarness({
      authStatus: PaymentStatus.FAILED,
    });

    await expect(
      service.create({ id: 'user-1' }, baseDto as any),
    ).rejects.toBeInstanceOf(HttpException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(dispatchService.dispatch).not.toHaveBeenCalled();
  });

  it('rejects stops missing coordinates', async () => {
    const { service } = buildHarness();

    await expect(
      service.create({ id: 'user-1' }, {
        ...baseDto,
        stops: [{ lat: 6.6, lng: 3.3 }, { address: 'no coords' }],
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('persists ordered drop-off stops with stable sequence values', async () => {
    const { service, tx } = buildHarness();

    await service.create({ id: 'user-1' }, {
      ...baseDto,
      stops: [
        { lat: 6.61, lng: 3.35, address: 'Stop A' },
        { lat: 6.62, lng: 3.36, address: 'Stop B' },
        { lat: 6.63, lng: 3.37 },
      ],
    } as any);

    expect(tx.bookingStop.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({ sequence: 0, lat: 6.61, address: 'Stop A' }),
        expect.objectContaining({ sequence: 1, lat: 6.62, address: 'Stop B' }),
        expect.objectContaining({ sequence: 2, lat: 6.63 }),
      ],
    });
  });

  it('persists custom-request fields on booking', async () => {
    const { service, tx } = buildHarness();

    await service.create({ id: 'user-1' }, {
      ...baseDto,
      isCustomRequest: true,
      requestedCompanyId: '11111111-1111-1111-1111-111111111111',
      requestedVehicleId: '22222222-2222-2222-2222-222222222222',
    } as any);

    expect(tx.booking.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        isCustomRequest: true,
        requestedCompanyId: '11111111-1111-1111-1111-111111111111',
        requestedVehicleId: '22222222-2222-2222-2222-222222222222',
      }),
    });
  });

  it('skips bookingStop write when no stops provided', async () => {
    const { service, tx } = buildHarness();

    await service.create({ id: 'user-1' }, baseDto as any);

    expect(tx.bookingStop.createMany).not.toHaveBeenCalled();
  });
});

describe('BookingsService lifecycle', () => {
  const pricing = { quote: jest.fn() };

  function buildLifecycleHarness(status: BookingStatus, overrides: any = {}) {
    const booking = {
      id: 'booking-1',
      userId: 'user-1',
      status,
      startedAt: null,
      completedAt: null,
      estimatedDurationMin: 60,
      pricingSnapshot: {
        bookingId: 'booking-1',
        totalAmountMinor: 120_000,
        baseAmountMinor: 100_000,
        currency: 'NGN',
      },
      payment: {
        id: 'payment-1',
        bookingId: 'booking-1',
        metadata: {},
      },
      assignments: [
        {
          guardId: 'guard-1',
          guard: {
            id: 'guard-1',
            userId: 'guard-user-1',
            companyId: 'company-1',
          },
        },
      ],
      ...overrides,
    };
    const prisma = {
      booking: {
        findUnique: jest.fn().mockResolvedValue(booking),
        update: jest.fn((args) =>
          Promise.resolve({ ...booking, ...args.data, id: args.where.id }),
        ),
      },
      payment: {
        update: jest.fn((args) =>
          Promise.resolve({
            ...booking.payment,
            ...args.data,
            bookingId: args.where.bookingId ?? booking.id,
          }),
        ),
      },
      bookingPricingSnapshot: {
        update: jest.fn((args) =>
          Promise.resolve({
            ...booking.pricingSnapshot,
            totalAmountMinor:
              booking.pricingSnapshot.totalAmountMinor +
              args.data.totalAmountMinor.increment,
            baseAmountMinor:
              booking.pricingSnapshot.baseAmountMinor +
              args.data.baseAmountMinor.increment,
          }),
        ),
      },
      companyAdminUser: {
        findUnique: jest.fn().mockResolvedValue({ companyId: 'company-1' }),
      },
    };
    const realtime = { emit: jest.fn() };
    const payments = {
      captureForBooking: jest.fn().mockResolvedValue({}),
      voidForBooking: jest.fn().mockResolvedValue({}),
      topUpForBooking: jest.fn().mockResolvedValue({}),
    };
    const service = new BookingsService(
      pricing as any,
      prisma as any,
      realtime as any,
      payments as any,
      {} as any,
    );
    return { service, prisma, realtime, payments, booking };
  }

  it.each([
    [
      BookingStatus.ACCEPTED,
      BookingStatus.ON_WAY,
      { id: 'guard-user-1', role: UserRole.GUARD },
    ],
    [
      BookingStatus.VEHICLE_ASSIGNED,
      BookingStatus.ON_WAY,
      { id: 'guard-user-1', role: UserRole.GUARD },
    ],
    [
      BookingStatus.ON_WAY,
      BookingStatus.IN_PROGRESS,
      { id: 'guard-user-1', role: UserRole.GUARD },
    ],
    [
      BookingStatus.IN_PROGRESS,
      BookingStatus.COMPLETED,
      { id: 'guard-user-1', role: UserRole.GUARD },
    ],
    [
      BookingStatus.DISPATCHING,
      BookingStatus.CANCELLED,
      { id: 'user-1', role: UserRole.USER },
    ],
    [
      BookingStatus.ACCEPTED,
      BookingStatus.CANCELLED,
      { id: 'user-1', role: UserRole.USER },
    ],
    [
      BookingStatus.ON_WAY,
      BookingStatus.CANCELLED,
      { id: 'user-1', role: UserRole.USER },
    ],
  ])('allows legal transition %s -> %s', async (from, to, actor) => {
    const { service, prisma, realtime } = buildLifecycleHarness(from);

    await expect(
      service.transition(actor as any, 'booking-1', to),
    ).resolves.toEqual({ booking: expect.objectContaining({ status: to }) });

    expect(prisma.booking.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'booking-1' },
        data: expect.objectContaining({ status: to }),
      }),
    );
    expect(realtime.emit).toHaveBeenCalledWith(
      'booking:booking-1',
      'status.change',
      expect.objectContaining({ from, to }),
    );
  });

  it.each([
    [BookingStatus.ACCEPTED, BookingStatus.COMPLETED],
    [BookingStatus.ON_WAY, BookingStatus.COMPLETED],
    [BookingStatus.COMPLETED, BookingStatus.CANCELLED],
    [BookingStatus.CANCELLED, BookingStatus.ON_WAY],
  ])('rejects illegal transition %s -> %s', async (from, to) => {
    const { service, prisma } = buildLifecycleHarness(from);

    await expect(
      service.transition(
        to === BookingStatus.CANCELLED
          ? { id: 'user-1', role: UserRole.USER }
          : { id: 'guard-user-1', role: UserRole.GUARD },
        'booking-1',
        to,
      ),
    ).rejects.toMatchObject({
      response: { errorCode: 'BOOKING_INVALID_TRANSITION' },
    });
    expect(prisma.booking.update).not.toHaveBeenCalled();
  });

  it.each([
    [BookingStatus.DISPATCHING, 'voidForBooking', 0],
    [BookingStatus.ACCEPTED, 'captureForBooking', 5_000],
    [BookingStatus.ON_WAY, 'captureForBooking', 120_000],
  ])(
    'applies cancellation payment tier for %s',
    async (status, method, amount) => {
      const { service, payments } = buildLifecycleHarness(status);

      await service.transition(
        { id: 'user-1', role: UserRole.USER },
        'booking-1',
        BookingStatus.CANCELLED,
      );

      if (method === 'voidForBooking') {
        expect(payments.voidForBooking).toHaveBeenCalledWith(
          'booking-1',
          'booking-1:cancel:void',
        );
        expect(payments.captureForBooking).not.toHaveBeenCalled();
      } else {
        expect(payments.captureForBooking).toHaveBeenCalledWith(
          'booking-1',
          amount,
          'booking-1:cancel:capture',
        );
      }
    },
  );

  it('pre-authorizes extension before recording pending extension', async () => {
    const { service, payments, prisma, realtime } = buildLifecycleHarness(
      BookingStatus.IN_PROGRESS,
    );

    await expect(
      service.extend({ id: 'user-1', role: UserRole.USER }, 'booking-1', {
        extraMinutes: 30,
      }),
    ).resolves.toEqual({
      pendingExtension: expect.objectContaining({ extraMinutes: 30 }),
    });

    expect(payments.topUpForBooking).toHaveBeenCalledWith(
      'booking-1',
      60_000,
      'booking-1:extend:30',
    );
    expect(prisma.payment.update).toHaveBeenCalledWith({
      where: { bookingId: 'booking-1' },
      data: {
        metadata: expect.objectContaining({
          pendingExtension: expect.objectContaining({ extraMinutes: 30 }),
        }),
      },
    });
    expect(realtime.emit).toHaveBeenCalledWith(
      'booking:booking-1',
      'extend.request',
      expect.objectContaining({ bookingId: 'booking-1' }),
    );
  });

  it('guard extension accept updates duration, pricing and emits resolved event', async () => {
    const requestedAt = new Date().toISOString();
    const { service, prisma, realtime } = buildLifecycleHarness(
      BookingStatus.IN_PROGRESS,
      {
        payment: {
          id: 'payment-1',
          bookingId: 'booking-1',
          metadata: {
            pendingExtension: {
              extraMinutes: 30,
              requestedAt,
              expiresAt: new Date(Date.now() + 60_000).toISOString(),
            },
          },
        },
      },
    );

    await expect(
      service.respondToExtension(
        { id: 'guard-user-1', role: UserRole.GUARD },
        'booking-1',
        { accept: true },
      ),
    ).resolves.toEqual(
      expect.objectContaining({
        accepted: true,
        reason: 'ACCEPTED',
      }),
    );

    expect(prisma.booking.update).toHaveBeenCalledWith({
      where: { id: 'booking-1' },
      data: { estimatedDurationMin: 90 },
    });
    expect(prisma.bookingPricingSnapshot.update).toHaveBeenCalledWith({
      where: { bookingId: 'booking-1' },
      data: {
        baseAmountMinor: { increment: 60_000 },
        totalAmountMinor: { increment: 60_000 },
      },
    });
    expect(realtime.emit).toHaveBeenCalledWith(
      'booking:booking-1',
      'extend.resolved',
      expect.objectContaining({ accepted: true, reason: 'ACCEPTED' }),
    );
  });
});
