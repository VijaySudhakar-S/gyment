-- Partner terms acceptance
ALTER TABLE "Dealer" ADD COLUMN IF NOT EXISTS "termsAcceptedAt" TIMESTAMP(3);
ALTER TABLE "Dealer" ADD COLUMN IF NOT EXISTS "termsVersion" TEXT;
