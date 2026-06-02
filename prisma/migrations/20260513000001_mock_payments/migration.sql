ALTER TYPE "PaymentGateway" ADD VALUE IF NOT EXISTS 'MOCK';

ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'AUTH_PENDING';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'CAPTURE_PENDING';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'VOID_PENDING';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'REFUND_PENDING';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'REFUNDED';

ALTER TABLE "Payment"
  ADD COLUMN "refundIntentId" TEXT,
  ADD COLUMN "paymentMethodToken" TEXT,
  ADD COLUMN "gatewayReference" TEXT,
  ADD COLUMN "idempotencyKey" TEXT,
  ADD COLUMN "refundedAmountMinor" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "failureCode" TEXT,
  ADD COLUMN "failureMessage" TEXT,
  ADD COLUMN "metadata" JSONB;

CREATE INDEX "Payment_gateway_gatewayReference_idx" ON "Payment"("gateway", "gatewayReference");
CREATE INDEX "Payment_idempotencyKey_idx" ON "Payment"("idempotencyKey");
