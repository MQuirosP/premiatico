-- CreateEnum
CREATE TYPE "SellerSettlementStatus" AS ENUM ('SETTLED', 'DEFAULTED', 'REVERSED');

-- AlterTable
ALTER TABLE "SellerAccountMovement" ADD COLUMN "campaignId" TEXT;

-- Backfill campaignId on existing order-linked movements
UPDATE "SellerAccountMovement" m
SET "campaignId" = o."campaignId"
FROM "Order" o
WHERE m."orderId" = o."id" AND m."campaignId" IS NULL;

-- CreateTable
CREATE TABLE "SellerCampaignSettlement" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "sellerId" TEXT NOT NULL,
    "status" "SellerSettlementStatus" NOT NULL DEFAULT 'SETTLED',
    "grossSales" INTEGER NOT NULL DEFAULT 0,
    "cashSales" INTEGER NOT NULL DEFAULT 0,
    "sinpeSales" INTEGER NOT NULL DEFAULT 0,
    "commissionEarned" INTEGER NOT NULL DEFAULT 0,
    "netCashToCollect" INTEGER NOT NULL DEFAULT 0,
    "priorCollections" INTEGER NOT NULL DEFAULT 0,
    "priorPayouts" INTEGER NOT NULL DEFAULT 0,
    "settledAmount" INTEGER NOT NULL DEFAULT 0,
    "unpaidAmount" INTEGER NOT NULL DEFAULT 0,
    "heldFundAmount" INTEGER NOT NULL DEFAULT 0,
    "fundReturnedAmount" INTEGER NOT NULL DEFAULT 0,
    "movementId" TEXT,
    "fundReturnMovementId" TEXT,
    "notes" TEXT,
    "settledById" TEXT,
    "settledAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reversedById" TEXT,
    "reversedAt" TIMESTAMP(3),
    "reversalReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SellerCampaignSettlement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SellerAccountMovement_sellerId_campaignId_createdAt_idx" ON "SellerAccountMovement"("sellerId", "campaignId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "SellerCampaignSettlement_movementId_key" ON "SellerCampaignSettlement"("movementId");

-- CreateIndex
CREATE UNIQUE INDEX "SellerCampaignSettlement_fundReturnMovementId_key" ON "SellerCampaignSettlement"("fundReturnMovementId");

-- CreateIndex
CREATE INDEX "SellerCampaignSettlement_campaignId_sellerId_status_idx" ON "SellerCampaignSettlement"("campaignId", "sellerId", "status");

-- CreateIndex
CREATE INDEX "SellerCampaignSettlement_sellerId_settledAt_idx" ON "SellerCampaignSettlement"("sellerId", "settledAt");

-- AddForeignKey
ALTER TABLE "SellerAccountMovement" ADD CONSTRAINT "SellerAccountMovement_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerCampaignSettlement" ADD CONSTRAINT "SellerCampaignSettlement_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerCampaignSettlement" ADD CONSTRAINT "SellerCampaignSettlement_sellerId_fkey" FOREIGN KEY ("sellerId") REFERENCES "AdminUser"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerCampaignSettlement" ADD CONSTRAINT "SellerCampaignSettlement_settledById_fkey" FOREIGN KEY ("settledById") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerCampaignSettlement" ADD CONSTRAINT "SellerCampaignSettlement_reversedById_fkey" FOREIGN KEY ("reversedById") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerCampaignSettlement" ADD CONSTRAINT "SellerCampaignSettlement_movementId_fkey" FOREIGN KEY ("movementId") REFERENCES "SellerAccountMovement"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SellerCampaignSettlement" ADD CONSTRAINT "SellerCampaignSettlement_fundReturnMovementId_fkey" FOREIGN KEY ("fundReturnMovementId") REFERENCES "SellerAccountMovement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
