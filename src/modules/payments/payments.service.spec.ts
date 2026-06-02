import { BadRequestException } from '@nestjs/common';
import { PaymentGateway, PaymentStatus } from '@prisma/client';
import { MOCK_PAYMENT_METHODS } from './mock-payment-methods';
import { MockPaymentGateway } from './mock-payment-gateway';
import { PaymentsService } from './payments.service';

describe('PaymentsService', () => {
  const basePrisma = () => ({
    payment: {
      create: jest.fn((args) => Promise.resolve({ id: 'pay-1', ...args.data })),
      findUnique: jest.fn(),
      update: jest.fn((args) =>
        Promise.resolve({ id: args.where.id, ...args.data }),
      ),
    },
  });

  it('authorizes a booking through the mock gateway', async () => {
    const prisma = basePrisma();
    const service = new PaymentsService(
      prisma as any,
      new MockPaymentGateway(),
    );

    const out = await service.authorizeForBooking({
      bookingId: 'booking-1',
      userId: 'user-1',
      amountMinor: 125000,
      currency: 'NGN',
      paymentMethodToken: MOCK_PAYMENT_METHODS.SUCCESS,
      idempotencyKey: 'booking-1:auth',
    });

    expect(out).toMatchObject({
      gateway: PaymentGateway.MOCK,
      status: PaymentStatus.AUTHORIZED,
      authAmountMinor: 125000,
      currency: 'NGN',
    });
    expect(prisma.payment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        bookingId: 'booking-1',
        gateway: PaymentGateway.MOCK,
        paymentMethodToken: MOCK_PAYMENT_METHODS.SUCCESS,
        idempotencyKey: 'booking-1:auth',
      }),
    });
  });

  it('persists deterministic mock authorization failure', async () => {
    const prisma = basePrisma();
    const service = new PaymentsService(
      prisma as any,
      new MockPaymentGateway(),
    );

    const out = await service.authorizeForBooking({
      bookingId: 'booking-1',
      userId: 'user-1',
      amountMinor: 125000,
      currency: 'NGN',
      paymentMethodToken: MOCK_PAYMENT_METHODS.AUTH_FAIL,
      idempotencyKey: 'booking-1:auth',
    });

    expect(out).toMatchObject({
      status: PaymentStatus.FAILED,
      failureCode: 'PAYMENT_AUTH_FAILED',
    });
  });

  it('captures only authorized payments', async () => {
    const prisma = basePrisma();
    prisma.payment.findUnique.mockResolvedValue({
      id: 'pay-1',
      status: PaymentStatus.AUTHORIZED,
      currency: 'NGN',
      paymentMethodToken: MOCK_PAYMENT_METHODS.SUCCESS,
    });
    const service = new PaymentsService(
      prisma as any,
      new MockPaymentGateway(),
    );

    await service.capture('pay-1', 90000, 'pay-1:capture');

    expect(prisma.payment.update).toHaveBeenCalledWith({
      where: { id: 'pay-1' },
      data: expect.objectContaining({
        status: PaymentStatus.CAPTURED,
        capturedAmountMinor: 90000,
      }),
    });
  });

  it('rejects invalid payment state transitions', async () => {
    const prisma = basePrisma();
    prisma.payment.findUnique.mockResolvedValue({
      id: 'pay-1',
      status: PaymentStatus.VOIDED,
      currency: 'NGN',
    });
    const service = new PaymentsService(
      prisma as any,
      new MockPaymentGateway(),
    );

    await expect(
      service.capture('pay-1', 90000, 'pay-1:capture'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('lists saved mock payment methods', async () => {
    const service = new PaymentsService({} as any, new MockPaymentGateway());

    await expect(service.listSavedMethods('user-1')).resolves.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: MOCK_PAYMENT_METHODS.SUCCESS }),
      ]),
    );
  });

  it('voids by booking only when payment is authorized', async () => {
    const prisma = basePrisma();
    prisma.payment.findUnique.mockImplementation((args: any) => {
      if (args.where.bookingId) {
        return Promise.resolve({
          id: 'pay-1',
          status: PaymentStatus.AUTHORIZED,
          currency: 'NGN',
          authAmountMinor: 100,
          paymentMethodToken: MOCK_PAYMENT_METHODS.SUCCESS,
        });
      }
      return Promise.resolve({
        id: 'pay-1',
        status: PaymentStatus.AUTHORIZED,
        currency: 'NGN',
        authAmountMinor: 100,
        paymentMethodToken: MOCK_PAYMENT_METHODS.SUCCESS,
      });
    });
    const service = new PaymentsService(
      prisma as any,
      new MockPaymentGateway(),
    );

    await service.voidForBooking('booking-1', 'booking-1:void');
    expect(prisma.payment.update).toHaveBeenCalledWith({
      where: { id: 'pay-1' },
      data: expect.objectContaining({ status: PaymentStatus.VOIDED }),
    });
  });

  it('voidForBooking is a no-op when already voided', async () => {
    const prisma = basePrisma();
    prisma.payment.findUnique.mockResolvedValue({
      id: 'pay-1',
      status: PaymentStatus.VOIDED,
      currency: 'NGN',
      authAmountMinor: 100,
    });
    const service = new PaymentsService(
      prisma as any,
      new MockPaymentGateway(),
    );

    await service.voidForBooking('booking-1', 'booking-1:void');
    expect(prisma.payment.update).not.toHaveBeenCalled();
  });

  it('tops up authorized payment by delta', async () => {
    const prisma = basePrisma();
    prisma.payment.findUnique.mockResolvedValue({
      id: 'pay-1',
      status: PaymentStatus.AUTHORIZED,
      currency: 'NGN',
      authAmountMinor: 100,
      paymentMethodToken: MOCK_PAYMENT_METHODS.SUCCESS,
    });
    const service = new PaymentsService(
      prisma as any,
      new MockPaymentGateway(),
    );

    await service.topUpForBooking('booking-1', 25, 'booking-1:topup:1');
    expect(prisma.payment.update).toHaveBeenCalledWith({
      where: { id: 'pay-1' },
      data: expect.objectContaining({
        status: PaymentStatus.AUTHORIZED,
        authAmountMinor: 125,
      }),
    });
  });

  it('reconciles a mock event and ignores replays', async () => {
    const prisma = basePrisma();
    prisma.payment.findUnique.mockResolvedValueOnce({
      id: 'pay-1',
      status: PaymentStatus.AUTH_PENDING,
      currency: 'NGN',
      authAmountMinor: 100,
      metadata: {},
    });
    prisma.payment.update.mockImplementationOnce((args: any) =>
      Promise.resolve({ id: args.where.id, ...args.data }),
    );
    prisma.payment.findUnique.mockResolvedValueOnce({
      id: 'pay-1',
      status: PaymentStatus.AUTHORIZED,
      currency: 'NGN',
      authAmountMinor: 100,
      metadata: { processedEventIds: ['evt-1'] },
    });

    const service = new PaymentsService(
      prisma as any,
      new MockPaymentGateway(),
    );

    const first = await service.reconcileMockEvent({
      paymentId: 'pay-1',
      eventId: 'evt-1',
      type: 'AUTH_RESOLVED',
      status: PaymentStatus.AUTHORIZED,
    });
    expect(first.replayed).toBe(false);
    expect(prisma.payment.update).toHaveBeenCalledTimes(1);

    const second = await service.reconcileMockEvent({
      paymentId: 'pay-1',
      eventId: 'evt-1',
      type: 'AUTH_RESOLVED',
      status: PaymentStatus.AUTHORIZED,
    });
    expect(second.replayed).toBe(true);
    expect(prisma.payment.update).toHaveBeenCalledTimes(1);
  });
});
