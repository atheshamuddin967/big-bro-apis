import { Injectable } from '@nestjs/common';
import { PaymentGateway, PaymentStatus, Prisma } from '@prisma/client';
import { PAYMENT_ERROR_CODES } from './payment-errors';
import {
  MOCK_PAYMENT_METHODS,
  MOCK_SAVED_PAYMENT_METHODS,
} from './mock-payment-methods';
import type {
  GatewayAuthorizeInput,
  GatewayPaymentActionInput,
  GatewayPaymentMethod,
  GatewayPaymentResult,
  PaymentGatewayAdapter,
} from './payment-gateway.interface';

@Injectable()
export class MockPaymentGateway implements PaymentGatewayAdapter {
  async listSavedMethods(_userId: string): Promise<GatewayPaymentMethod[]> {
    return [...MOCK_SAVED_PAYMENT_METHODS];
  }

  async authorize(input: GatewayAuthorizeInput): Promise<GatewayPaymentResult> {
    if (input.paymentMethodToken === MOCK_PAYMENT_METHODS.AUTH_FAIL) {
      return this.failure('auth', PAYMENT_ERROR_CODES.AUTH_FAILED);
    }
    if (input.paymentMethodToken === MOCK_PAYMENT_METHODS.RETRY_REQUIRED) {
      return this.pending('auth', PaymentStatus.AUTH_PENDING);
    }

    return this.success('auth', PaymentStatus.AUTHORIZED, {
      bookingId: input.bookingId,
      amountMinor: input.amountMinor,
    });
  }

  async capture(
    input: GatewayPaymentActionInput,
  ): Promise<GatewayPaymentResult> {
    if (input.paymentMethodToken === MOCK_PAYMENT_METHODS.CAPTURE_FAIL) {
      return this.failure('capture', PAYMENT_ERROR_CODES.CAPTURE_FAILED);
    }

    return this.success('capture', PaymentStatus.CAPTURED, {
      paymentId: input.paymentId,
      amountMinor: input.amountMinor,
    });
  }

  async void(input: GatewayPaymentActionInput): Promise<GatewayPaymentResult> {
    if (input.paymentMethodToken === MOCK_PAYMENT_METHODS.VOID_FAIL) {
      return this.failure('void', PAYMENT_ERROR_CODES.VOID_FAILED);
    }

    return this.success('void', PaymentStatus.VOIDED, {
      paymentId: input.paymentId,
    });
  }

  async refund(
    input: GatewayPaymentActionInput,
  ): Promise<GatewayPaymentResult> {
    return this.success('refund', PaymentStatus.REFUNDED, {
      paymentId: input.paymentId,
      amountMinor: input.amountMinor,
    });
  }

  async topUp(input: GatewayPaymentActionInput): Promise<GatewayPaymentResult> {
    if (input.paymentMethodToken === MOCK_PAYMENT_METHODS.AUTH_FAIL) {
      return this.failure('top_up', PAYMENT_ERROR_CODES.TOP_UP_FAILED);
    }

    return this.success('top_up', PaymentStatus.AUTHORIZED, {
      paymentId: input.paymentId,
      amountMinor: input.amountMinor,
    });
  }

  private success(
    action: string,
    status: PaymentStatus,
    metadata: Prisma.InputJsonObject,
  ): GatewayPaymentResult {
    const intentId = this.intentId(action);
    return {
      gateway: PaymentGateway.MOCK,
      status,
      intentId,
      reference: intentId,
      metadata,
    };
  }

  private pending(action: string, status: PaymentStatus): GatewayPaymentResult {
    const intentId = this.intentId(action);
    return {
      gateway: PaymentGateway.MOCK,
      status,
      intentId,
      reference: intentId,
      metadata: { pending: true },
    };
  }

  private failure(action: string, failureCode: string): GatewayPaymentResult {
    const intentId = this.intentId(action);
    return {
      gateway: PaymentGateway.MOCK,
      status: PaymentStatus.FAILED,
      intentId,
      reference: intentId,
      failureCode,
      failureMessage: `Mock ${action} failed`,
      metadata: { failed: true },
    };
  }

  private intentId(action: string): string {
    return `mock_${action}_${Date.now()}_${Math.random()
      .toString(36)
      .slice(2, 10)}`;
  }
}
