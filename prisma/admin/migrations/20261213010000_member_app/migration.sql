-- Member app: directory (mobile → gyms, with each gym's PIN), wrong-PIN guard, one-time invite links

CREATE TABLE IF NOT EXISTS "MemberDirectory" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "appAccess" BOOLEAN NOT NULL DEFAULT true,
    "pinHash" TEXT,
    "invitedAt" TIMESTAMP(3),
    "joinedAt" TIMESTAMP(3),
    "lastSeenAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MemberDirectory_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MemberDirectory_gymId_memberId_key" ON "MemberDirectory"("gymId", "memberId");
CREATE INDEX IF NOT EXISTS "MemberDirectory_phone_idx" ON "MemberDirectory"("phone");
ALTER TABLE "MemberDirectory" ADD CONSTRAINT "MemberDirectory_gymId_fkey" FOREIGN KEY ("gymId") REFERENCES "Gym"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE IF NOT EXISTS "MemberLogin" (
    "phone" TEXT NOT NULL,
    "failedCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "MemberLogin_pkey" PRIMARY KEY ("phone")
);

CREATE TABLE IF NOT EXISTS "MemberInvite" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "gymId" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MemberInvite_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "MemberInvite_tokenHash_key" ON "MemberInvite"("tokenHash");
CREATE INDEX IF NOT EXISTS "MemberInvite_gymId_memberId_idx" ON "MemberInvite"("gymId", "memberId");
