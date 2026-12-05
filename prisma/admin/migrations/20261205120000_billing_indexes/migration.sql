-- Indexes for current-period lookups, the daily billing job, revenue and the activity feed

CREATE INDEX IF NOT EXISTS "GymSubscription_gymId_startDate_idx" ON "GymSubscription"("gymId", "startDate");
CREATE INDEX IF NOT EXISTS "GymSubscription_status_renewalDate_idx" ON "GymSubscription"("status", "renewalDate");
CREATE INDEX IF NOT EXISTS "SubscriptionPayment_status_paidAt_idx" ON "SubscriptionPayment"("status", "paidAt");
CREATE INDEX IF NOT EXISTS "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- Invoice/receipt numbering sequence (also created on demand by the app; harmless if it exists)
CREATE SEQUENCE IF NOT EXISTS "billing_doc_seq" START 1;

-- Money guards at the database level (NOT VALID = enforced for new/updated rows, existing rows untouched)
DO $$ BEGIN
  ALTER TABLE "GymSubscription" ADD CONSTRAINT "GymSubscription_price_nonneg" CHECK ("price" >= 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "GymSubscription" ADD CONSTRAINT "GymSubscription_paid_range" CHECK ("amountPaid" >= 0 AND "amountPaid" <= "price") NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "GymSubscription" ADD CONSTRAINT "GymSubscription_period_order" CHECK ("renewalDate" > "startDate") NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "SubscriptionPayment" ADD CONSTRAINT "SubscriptionPayment_amount_pos" CHECK ("amount" > 0) NOT VALID;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
