-- AlterTable
ALTER TABLE "AdminUser" ADD COLUMN IF NOT EXISTS "hasCompletedCampaignTour" BOOLEAN NOT NULL DEFAULT false;
