import type { PaymentGateway, PaymentStatus, Prisma } from '@prisma/client';

export interface GatewayPaymentMethod {
  id: string;
  label: string;
  brand: string;
  last4: string;
  isDefault: boolean;
}

export interface GatewayAuthorizeInput {
  bookingId: string;
  userId: string;
  amountMinor: number;
  currency: string;
  paymentMethodToken: string;
  idempotencyKey: string;
}

export interface GatewayPaymentActionInput {
  paymentId: string;
  amountMinor: number;
  currency: string;
  idempotencyKey: string;
  paymentMethodToken?: string;
}

export interface GatewayPaymentResult {
  gateway: PaymentGateway;
  status: PaymentStatus;
  intentId: string;
  reference: string;
  failureCode?: string;
  failureMessage?: string;
  metadata?: Prisma.InputJsonObject;
}

export interface PaymentGatewayAdapter {
  listSavedMethods(userId: string): Promise<GatewayPaymentMethod[]>;
  authorize(input: GatewayAuthorizeInput): Promise<GatewayPaymentResult>;
  capture(input: GatewayPaymentActionInput): Promise<GatewayPaymentResult>;
  void(input: GatewayPaymentActionInput): Promise<GatewayPaymentResult>;
  refund(input: GatewayPaymentActionInput): Promise<GatewayPaymentResult>;
  topUp(input: GatewayPaymentActionInput): Promise<GatewayPaymentResult>;
}

export const PAYMENT_GATEWAY = Symbol('PAYMENT_GATEWAY');
