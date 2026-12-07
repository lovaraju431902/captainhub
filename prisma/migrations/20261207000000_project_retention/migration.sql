ALTER TABLE "Project" ADD COLUMN "storagePrefix" TEXT;
ALTER TABLE "Project" ADD COLUMN "expiresAt" DATETIME;
ALTER TABLE "Project" ADD COLUMN "purgeStartedAt" DATETIME;
CREATE INDEX "Project_expiresAt_purgeStartedAt_idx" ON "Project"("expiresAt", "purgeStartedAt");
