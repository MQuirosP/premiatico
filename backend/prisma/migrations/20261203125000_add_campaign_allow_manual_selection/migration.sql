-- AlterTable Campaign
ALTER TABLE "Campaign"
  ADD COLUMN IF NOT EXISTS "allowManualSelection" BOOLEAN NOT NULL DEFAULT true;
