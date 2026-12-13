-- Member app: weekly goal, leaderboard privacy, member-added measurements
ALTER TABLE "Member" ADD COLUMN IF NOT EXISTS "weeklyGoal" INTEGER NOT NULL DEFAULT 3;
ALTER TABLE "Member" ADD COLUMN IF NOT EXISTS "hideFromLeaderboard" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "MemberMeasurement" ADD COLUMN IF NOT EXISTS "addedBy" TEXT;
