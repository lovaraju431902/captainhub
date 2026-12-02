ALTER TABLE "Job" ADD COLUMN "attempt" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "Job" ADD COLUMN "leaseToken" TEXT;
ALTER TABLE "Job" ADD COLUMN "leaseUntil" DATETIME;
ALTER TABLE "Job" ADD COLUMN "dispatchAfter" DATETIME;
CREATE INDEX "Job_state_dispatchAfter_idx" ON "Job"("state", "dispatchAfter");
