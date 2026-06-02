import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { Payment, PaymentStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../../common/prisma/prisma.service';
import { PAYMENT_ERROR_CODES } from './payment-errors';
import {
  PAYMENT_GATEWAY,
  type GatewayAuthorizeInput,
  type GatewayPaymentResult,
  type PaymentGatewayAdapter,
} from './payment-gateway.interface';

export type MockEventType =
  | 'AUTH_RESOLVED'
  | 'CAPTURE_RESOLVED'
  | 'VOID_RESOLVED'
  | 'REFUND_RESOLVED';

export interface MockEventInput {
  paymentId: string;
  eventId: string;
  type: MockEventType;
  status: PaymentStatus;
  amountMinor?: number;
  failureCode?: string;
  failureMessage?: string;
}

@Injectable()
export class PaymentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(PAYMENT_GATEWAY)
    private readonly gateway: PaymentGatewayAdapter,
  ) {}

  listSavedMethods(userId: string) {
    return this.gateway.listSavedMethods(userId);
  }

  authorize(input: GatewayAuthorizeInput): Promise<GatewayPaymentResult> {
    return this.gateway.authorize(input);
  }

  async authorizeForBooking(input: {
    bookingId: string;
    userId: string;
    amountMinor: number;
    currency: string;
    paymentMethodToken: string;
    idempotencyKey: string;
  }) {
    const result = await this.gateway.authorize(input);
    return this.prisma.payment.create({
      data: this.buildAuthorizationData(input, result),
    });
  }

  buildAuthorizationData(
    input: {
      bookingId: string;
      amountMinor: number;
      currency: string;
      paymentMethodToken: string;
      idempotencyKey: string;
    },
    result: GatewayPaymentResult,
  ): Prisma.PaymentUncheckedCreateInput {
    return {
      bookingId: input.bookingId,
      gateway: result.gateway,
      authIntentId: result.intentId,
      paymentMethodToken: input.paymentMethodToken,
      gatewayReference: result.reference,
      idempotencyKey: input.idempotencyKey,
      authAmountMinor: input.amountMinor,
      status: result.status,
      currency: input.currency,
      failureCode: result.failureCode,
      failureMessage: result.failureMessage,
      metadata: result.metadata,
    };
  }

  async captureForBooking(
    bookingId: string,
    amountMinor: number,
    idempotencyKey: string,
  ) {
    const payment = await this.requirePaymentByBooking(bookingId);
    if (payment.status === PaymentStatus.CAPTURED) {
      return payment;
    }
    return this.capture(payment.id, amountMinor, idempotencyKey);
  }

  async voidForBooking(bookingId: string, idempotencyKey: string) {
    const payment = await this.requirePaymentByBooking(bookingId);
    if (payment.status === PaymentStatus.VOIDED) {
      return payment;
    }
    if (
      payment.status !== PaymentStatus.AUTHORIZED &&
      payment.status !== PaymentStatus.AUTH_PENDING
    ) {
      return payment;
    }
    return this.void(payment.id, idempotencyKey);
  }

  async topUpForBooking(
    bookingId: string,
    deltaAmountMinor: number,
    idempotencyKey: string,
  ) {
    const payment = await this.requirePaymentByBooking(bookingId);
    return this.topUp(payment.id, deltaAmountMinor, idempotencyKey);
  }

  async capture(
    paymentId: string,
    amountMinor: number,
    idempotencyKey: string,
  ) {
    const payment = await this.requirePayment(paymentId);
    this.assertStatus(payment.status, [PaymentStatus.AUTHORIZED]);
    const result = await this.gateway.capture({
      paymentId,
      amountMinor,
      currency: payment.currency,
      idempotencyKey,
      paymentMethodToken: payment.paymentMethodToken ?? undefined,
    });

    return this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        captureIntentId: result.intentId,
        gatewayReference: result.reference,
        capturedAmountMinor:
          result.status === PaymentStatus.CAPTURED ? amountMinor : 0,
        status: result.status,
        failureCode: result.failureCode,
        failureMessage: result.failureMessage,
        metadata: result.metadata,
      },
    });
  }

  async void(paymentId: string, idempotencyKey: string) {
    const payment = await this.requirePayment(paymentId);
    this.assertStatus(payment.status, [
      PaymentStatus.AUTH_PENDING,
      PaymentStatus.AUTHORIZED,
    ]);
    const result = await this.gateway.void({
      paymentId,
      amountMinor: payment.authAmountMinor,
      currency: payment.currency,
      idempotencyKey,
      paymentMethodToken: payment.paymentMethodToken ?? undefined,
    });

    return this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        gatewayReference: result.reference,
        status: result.status,
        failureCode: result.failureCode,
        failureMessage: result.failureMessage,
        metadata: result.metadata,
      },
    });
  }

  async refund(paymentId: string, amountMinor: number, idempotencyKey: string) {
    const payment = await this.requirePayment(paymentId);
    this.assertStatus(payment.status, [PaymentStatus.CAPTURED]);
    const result = await this.gateway.refund({
      paymentId,
      amountMinor,
      currency: payment.currency,
      idempotencyKey,
    });

    return this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        refundIntentId: result.intentId,
        gatewayReference: result.reference,
        refundedAmountMinor:
          result.status === PaymentStatus.REFUNDED ? amountMinor : 0,
        status: result.status,
        failureCode: result.failureCode,
        failureMessage: result.failureMessage,
        metadata: result.metadata,
      },
    });
  }

  async topUp(
    paymentId: string,
    amountMinor: number,
    idempotencyKey: string,
    paymentMethodToken?: string,
  ) {
    const payment = await this.requirePayment(paymentId);
    this.assertStatus(payment.status, [PaymentStatus.AUTHORIZED]);
    const result = await this.gateway.topUp({
      paymentId,
      amountMinor,
      currency: payment.currency,
      idempotencyKey,
      paymentMethodToken:
        paymentMethodToken ?? payment.paymentMethodToken ?? undefined,
    });

    return this.prisma.payment.update({
      where: { id: paymentId },
      data: {
        authIntentId: result.intentId,
        gatewayReference: result.reference,
        authAmountMinor:
          result.status === PaymentStatus.AUTHORIZED
            ? payment.authAmountMinor + amountMinor
            : payment.authAmountMinor,
        status: result.status,
        failureCode: result.failureCode,
        failureMessage: result.failureMessage,
        metadata: result.metadata,
      },
    });
  }

  async reconcileMockEvent(input: MockEventInput) {
    const payment = await this.requirePayment(input.paymentId);
    const metadata = (payment.metadata ?? {}) as Prisma.JsonObject;
    const processed = Array.isArray(
      (metadata as { processedEventIds?: unknown }).processedEventIds,
    )
      ? (metadata as { processedEventIds: string[] }).processedEventIds
      : [];

    if (processed.includes(input.eventId)) {
      return { payment, replayed: true };
    }

    const nextMetadata: Prisma.InputJsonObject = {
      ...(metadata as Prisma.InputJsonObject),
      processedEventIds: [...processed, input.eventId],
      lastMockEvent: {
        id: input.eventId,
        type: input.type,
        status: input.status,
        receivedAt: new Date().toISOString(),
      },
    };

    const data: Prisma.PaymentUpdateInput = {
      status: input.status,
      failureCode: input.failureCode ?? null,
      failureMessage: input.failureMessage ?? null,
      metadata: nextMetadata,
    };

    if (
      input.type === 'CAPTURE_RESOLVED' &&
      input.status === PaymentStatus.CAPTURED &&
      typeof input.amountMinor === 'number'
    ) {
      data.capturedAmountMinor = input.amountMinor;
    }

    const updated = await this.prisma.payment.update({
      where: { id: payment.id },
      data,
    });
    return { payment: updated, replayed: false };
  }

  private async requirePayment(paymentId: string): Promise<Payment> {
    const payment = await this.prisma.payment.findUnique({
      where: { id: paymentId },
    });
    if (!payment) {
      throw new BadRequestException({
        errorCode: PAYMENT_ERROR_CODES.INVALID_STATE,
        message: 'Payment was not found',
      });
    }
    return payment;
  }

  private async requirePaymentByBooking(bookingId: string): Promise<Payment> {
    const payment = await this.prisma.payment.findUnique({
      where: { bookingId },
    });
    if (!payment) {
      throw new BadRequestException({
        errorCode: PAYMENT_ERROR_CODES.INVALID_STATE,
        message: 'Payment for booking was not found',
      });
    }
    return payment;
  }

  private assertStatus(actual: PaymentStatus, allowed: PaymentStatus[]) {
    if (!allowed.includes(actual)) {
      throw new BadRequestException({
        errorCode: PAYMENT_ERROR_CODES.INVALID_STATE,
        message: `Payment status ${actual} cannot perform this action`,
      });
    }
  }
}
