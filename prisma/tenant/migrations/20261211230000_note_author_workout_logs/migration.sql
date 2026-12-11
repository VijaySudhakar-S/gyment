-- AlterTable
ALTER TABLE "MemberNote" ADD COLUMN "authorId" TEXT;

-- CreateTable
CREATE TABLE "WorkoutLog" (
    "id" TEXT NOT NULL,
    "memberId" TEXT NOT NULL,
    "planId" TEXT,
    "day" DATE NOT NULL,
    "exercise" TEXT NOT NULL,
    "sets" INTEGER NOT NULL DEFAULT 0,
    "reps" TEXT,
    "weight" TEXT,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WorkoutLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkoutLog_memberId_day_idx" ON "WorkoutLog"("memberId", "day");

-- AddForeignKey
ALTER TABLE "WorkoutLog" ADD CONSTRAINT "WorkoutLog_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;
