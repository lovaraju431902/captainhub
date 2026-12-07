ALTER TABLE "Project" ADD COLUMN "storagePrefix" TEXT;
ALTER TABLE "Project" ADD COLUMN "expiresAt" TIMESTAMP(3);
ALTER TABLE "Project" ADD COLUMN "purgeStartedAt" TIMESTAMP(3);
CREATE INDEX "Project_expiresAt_purgeStartedAt_idx" ON "Project"("expiresAt", "purgeStartedAt");
