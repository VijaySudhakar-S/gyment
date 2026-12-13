-- Dealer (partner) program
CREATE TYPE "DealerStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'SUSPENDED');
CREATE TYPE "CommissionStatus" AS ENUM ('PENDING', 'READY', 'PAID', 'REVERSED');
CREATE TYPE "CommissionKind" AS ENUM ('COMMISSION', 'BONUS');
CREATE TYPE "DealerLeadStatus" AS ENUM ('VISITED', 'FOLLOW_UP', 'SIGNED_UP', 'NOT_INTERESTED');

ALTER TABLE "PlatformConfig"
  ADD COLUMN "dealerEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "dealerRate1" INTEGER NOT NULL DEFAULT 20,
  ADD COLUMN "dealerRate2" INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN "dealerRate3" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "dealerTier2Gyms" INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN "dealerTier3Gyms" INTEGER NOT NULL DEFAULT 25,
  ADD COLUMN "dealerBonus" INTEGER NOT NULL DEFAULT 300,
  ADD COLUMN "dealerHoldDays" INTEGER NOT NULL DEFAULT 15,
  ADD COLUMN "dealerMinPayout" INTEGER NOT NULL DEFAULT 500,
  ADD COLUMN "dealerMonths" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "demoGymId" TEXT;

CREATE TABLE "Dealer" (
  "id" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "phone" TEXT NOT NULL,
  "email" TEXT,
  "city" TEXT NOT NULL,
  "area" TEXT,
  "about" TEXT,
  "upiId" TEXT,
  "pan" TEXT,
  "status" "DealerStatus" NOT NULL DEFAULT 'PENDING',
  "pinHash" TEXT NOT NULL,
  "failedCount" INTEGER NOT NULL DEFAULT 0,
  "lockedUntil" TIMESTAMP(3),
  "rejectReason" TEXT,
  "approvedAt" TIMESTAMP(3),
  "lastSeenAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "Dealer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Dealer_code_key" ON "Dealer"("code");
CREATE UNIQUE INDEX "Dealer_phone_key" ON "Dealer"("phone");
CREATE INDEX "Dealer_status_idx" ON "Dealer"("status");

CREATE TABLE "DealerGym" (
  "gymId" TEXT NOT NULL,
  "dealerId" TEXT NOT NULL,
  "linkedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "bonusGiven" BOOLEAN NOT NULL DEFAULT false,
  CONSTRAINT "DealerGym_pkey" PRIMARY KEY ("gymId")
);
CREATE INDEX "DealerGym_dealerId_idx" ON "DealerGym"("dealerId");

CREATE TABLE "DealerPayout" (
  "id" TEXT NOT NULL,
  "dealerId" TEXT NOT NULL,
  "amount" DECIMAL(10,2) NOT NULL,
  "tds" DECIMAL(10,2) NOT NULL DEFAULT 0,
  "net" DECIMAL(10,2) NOT NULL,
  "method" TEXT NOT NULL DEFAULT 'UPI',
  "reference" TEXT NOT NULL,
  "upiId" TEXT,
  "note" TEXT,
  "paidAt" TIMESTAMP(3) NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DealerPayout_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DealerPayout_dealerId_paidAt_idx" ON "DealerPayout"("dealerId", "paidAt");

CREATE TABLE "DealerCommission" (
  "id" TEXT NOT NULL,
  "dealerId" TEXT NOT NULL,
  "gymId" TEXT NOT NULL,
  "paymentId" TEXT NOT NULL,
  "kind" "CommissionKind" NOT NULL DEFAULT 'COMMISSION',
  "baseAmount" DECIMAL(10,2) NOT NULL,
  "rate" INTEGER,
  "amount" DECIMAL(10,2) NOT NULL,
  "status" "CommissionStatus" NOT NULL DEFAULT 'PENDING',
  "readyOn" TIMESTAMP(3) NOT NULL,
  "payoutId" TEXT,
  "reversedReason" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DealerCommission_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DealerCommission_paymentId_kind_key" ON "DealerCommission"("paymentId", "kind");
CREATE INDEX "DealerCommission_dealerId_status_idx" ON "DealerCommission"("dealerId", "status");
CREATE INDEX "DealerCommission_status_readyOn_idx" ON "DealerCommission"("status", "readyOn");

CREATE TABLE "DealerLead" (
  "id" TEXT NOT NULL,
  "dealerId" TEXT NOT NULL,
  "gymName" TEXT NOT NULL,
  "ownerName" TEXT,
  "phone" TEXT,
  "area" TEXT,
  "status" "DealerLeadStatus" NOT NULL DEFAULT 'VISITED',
  "note" TEXT,
  "followUpOn" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "DealerLead_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "DealerLead_dealerId_status_idx" ON "DealerLead"("dealerId", "status");

ALTER TABLE "DealerGym" ADD CONSTRAINT "DealerGym_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealerGym" ADD CONSTRAINT "DealerGym_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealerPayout" ADD CONSTRAINT "DealerPayout_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealerCommission" ADD CONSTRAINT "DealerCommission_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealerCommission" ADD CONSTRAINT "DealerCommission_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DealerCommission" ADD CONSTRAINT "DealerCommission_payoutId_fkey" FOREIGN KEY ("payoutId") REFERENCES "DealerPayout"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DealerLead" ADD CONSTRAINT "DealerLead_dealerId_fkey" FOREIGN KEY ("dealerId") REFERENCES "Dealer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
