-- AlterEnum AdminRole
ALTER TYPE "AdminRole" ADD VALUE IF NOT EXISTS 'SELLER';

-- AlterEnum PaymentMethod
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'CASH';

-- AlterEnum OrderChannel
ALTER TYPE "OrderChannel" ADD VALUE IF NOT EXISTS 'SELLER';

-- CreateEnum SellerMovementType
DO $$ BEGIN
  CREATE TYPE "SellerMovementType" AS ENUM (
    'OPENING_FUND',
    'FUND_RETURN',
    'CASH_SALE',
    'SINPE_COMMISSION',
    'COLLECTION',
    'PAYOUT',
    'ORDER_REVERSAL',
    'ADJUSTMENT'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateEnum CampaignExpenseCategory
DO $$ BEGIN
  CREATE TYPE "CampaignExpenseCategory" AS ENUM (
    'PRIZE',
    'MARKETING',
    'OPERATIONAL',
    'OTHER'
  );
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- AlterTable AdminUser
ALTER TABLE "AdminUser"
  ADD COLUMN IF NOT EXISTS "defaultCommissionBps" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "cashFundAmount" INTEGER NOT NULL DEFAULT 0;

-- AlterTable Order
ALTER TABLE "Order"
  ADD COLUMN IF NOT EXISTS "sellerId" TEXT,
  ADD COLUMN IF NOT EXISTS "commissionRateBps" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "commissionAmount" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "netPlatformAmount" INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS "Order_sellerId_status_idx" ON "Order"("sellerId", "status");

DO $$ BEGIN
  ALTER TABLE "Order"
    ADD CONSTRAINT "Order_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "AdminUser"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable SellerCampaignCommission
CREATE TABLE IF NOT EXISTS "SellerCampaignCommission" (
  "id" TEXT NOT NULL,
  "sellerId" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "commissionBps" INTEGER NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SellerCampaignCommission_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SellerCampaignCommission_sellerId_campaignId_key"
  ON "SellerCampaignCommission"("sellerId", "campaignId");
CREATE INDEX IF NOT EXISTS "SellerCampaignCommission_campaignId_idx"
  ON "SellerCampaignCommission"("campaignId");

DO $$ BEGIN
  ALTER TABLE "SellerCampaignCommission"
    ADD CONSTRAINT "SellerCampaignCommission_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "AdminUser"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "SellerCampaignCommission"
    ADD CONSTRAINT "SellerCampaignCommission_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable SellerAccountMovement
CREATE TABLE IF NOT EXISTS "SellerAccountMovement" (
  "id" TEXT NOT NULL,
  "sellerId" TEXT NOT NULL,
  "orderId" TEXT,
  "type" "SellerMovementType" NOT NULL,
  "amount" INTEGER NOT NULL,
  "balanceAfter" INTEGER NOT NULL,
  "notes" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SellerAccountMovement_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SellerAccountMovement_sellerId_createdAt_idx"
  ON "SellerAccountMovement"("sellerId", "createdAt");
CREATE INDEX IF NOT EXISTS "SellerAccountMovement_orderId_idx"
  ON "SellerAccountMovement"("orderId");

DO $$ BEGIN
  ALTER TABLE "SellerAccountMovement"
    ADD CONSTRAINT "SellerAccountMovement_sellerId_fkey"
    FOREIGN KEY ("sellerId") REFERENCES "AdminUser"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "SellerAccountMovement"
    ADD CONSTRAINT "SellerAccountMovement_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "SellerAccountMovement"
    ADD CONSTRAINT "SellerAccountMovement_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "AdminUser"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

-- CreateTable CampaignExpense
CREATE TABLE IF NOT EXISTS "CampaignExpense" (
  "id" TEXT NOT NULL,
  "campaignId" TEXT NOT NULL,
  "category" "CampaignExpenseCategory" NOT NULL DEFAULT 'OPERATIONAL',
  "description" TEXT NOT NULL,
  "amount" INTEGER NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CampaignExpense_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "CampaignExpense_campaignId_category_idx"
  ON "CampaignExpense"("campaignId", "category");

DO $$ BEGIN
  ALTER TABLE "CampaignExpense"
    ADD CONSTRAINT "CampaignExpense_campaignId_fkey"
    FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id")
    ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
  ALTER TABLE "CampaignExpense"
    ADD CONSTRAINT "CampaignExpense_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "AdminUser"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
