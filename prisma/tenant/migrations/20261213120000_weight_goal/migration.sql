-- Member app: weight goal
ALTER TABLE "Member" ADD COLUMN IF NOT EXISTS "weightGoalKg" DECIMAL(5,2);
