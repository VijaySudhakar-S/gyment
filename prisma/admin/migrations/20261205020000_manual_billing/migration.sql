-- Manual billing: invoice state on each subscription period + payment ledger

CREATE TYPE "SubscriptionPaymentStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'WAIVED');
CREATE TYPE "PaymentMethod" AS ENUM ('UPI', 'BANK_TRANSFER', 'CASH', 'CHEQUE', 'CARD', 'RAZORPAY', 'OTHER');
CREATE TYPE "PaymentRecordStatus" AS ENUM ('CAPTURED', 'VOIDED', 'REFUNDED');
CREATE TYPE "PaymentProvider" AS ENUM ('MANUAL', 'RAZORPAY');

ALTER TABLE "GymSubscription"
  ADD COLUMN "invoiceNo" TEXT,
  ADD COLUMN "paymentStatus" "SubscriptionPaymentStatus" NOT NULL DEFAULT 'PENDING',
  ADD COLUMN "amountPaid" DECIMAL(10,2) NOT NULL DEFAULT 0,
  ADD COLUMN "dueDate" TIMESTAMP(3),
  ADD COLUMN "waivedReason" TEXT,
  ADD COLUMN "waivedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "GymSubscription_invoiceNo_key" ON "GymSubscription"("invoiceNo");
CREATE INDEX "GymSubscription_paymentStatus_idx" ON "GymSubscription"("paymentStatus");

-- Existing periods: free ones are settled; paid ones were collected outside the app,
-- so treat them as PAID (amountPaid = price) rather than flagging every gym as overdue.
UPDATE "GymSubscription" SET "paymentStatus" = 'PAID', "amountPaid" = "price", "dueDate" = "startDate";

CREATE SEQUENCE IF NOT EXISTS "billing_doc_seq" START 1;

UPDATE "GymSubscription"
  SET "invoiceNo" = 'GYM-INV-' || to_char("createdAt", 'YYYY') || '-' || lpad(nextval('"billing_doc_seq"')::text, 5, '0')
  WHERE "price" > 0;

CREATE TABLE "SubscriptionPayment" (
  "id" TEXT NOT NULL,
  "subscriptionId" TEXT NOT NULL,
  "gymId" TEXT NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "method" "PaymentMethod" NOT NULL,
  "status" "PaymentRecordStatus" NOT NULL DEFAULT 'CAPTURED',
  "reference" TEXT,
  "paidAt" TIMESTAMP(3) NOT NULL,
  "note" TEXT,
  "receiptNo" TEXT NOT NULL,
  "provider" "PaymentProvider" NOT NULL DEFAULT 'MANUAL',
  "providerOrderId" TEXT,
  "providerPaymentId" TEXT,
  "rawPayload" JSONB,
  "recordedById" TEXT,
  "voidedReason" TEXT,
  "voidedAt" TIMESTAMP(3),
  "voidedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "SubscriptionPayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SubscriptionPayment_receiptNo_key" ON "SubscriptionPayment"("receiptNo");
CREATE UNIQUE INDEX "SubscriptionPayment_providerPaymentId_key" ON "SubscriptionPayment"("providerPaymentId");
CREATE UNIQUE INDEX "SubscriptionPayment_method_reference_key" ON "SubscriptionPayment"("method", "reference");
CREATE INDEX "SubscriptionPayment_subscriptionId_idx" ON "SubscriptionPayment"("subscriptionId");
CREATE INDEX "SubscriptionPayment_gymId_paidAt_idx" ON "SubscriptionPayment"("gymId", "paidAt");

ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_subscriptionId_fkey"
  FOREIGN KEY ("subscriptionId") REFERENCES "GymSubscription"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_recordedById_fkey"
  FOREIGN KEY ("recordedById") REFERENCES "SuperAdmin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PlatformConfig"
  ADD COLUMN "graceDays" INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN "dueSoonDays" INTEGER NOT NULL DEFAULT 7,
  ADD COLUMN "billingUpiId" TEXT,
  ADD COLUMN "billingPayeeName" TEXT,
  ADD COLUMN "billingBankDetails" TEXT;
