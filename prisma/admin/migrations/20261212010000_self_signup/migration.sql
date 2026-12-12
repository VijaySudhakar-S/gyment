-- Self signup: gym owners can create a trial account from the landing page
ALTER TABLE "PlatformConfig" ADD COLUMN IF NOT EXISTS "signupEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "PlatformConfig" ADD COLUMN IF NOT EXISTS "trialDays" INTEGER NOT NULL DEFAULT 14;
ALTER TABLE "PlatformConfig" ADD COLUMN IF NOT EXISTS "trialPlanId" TEXT;
