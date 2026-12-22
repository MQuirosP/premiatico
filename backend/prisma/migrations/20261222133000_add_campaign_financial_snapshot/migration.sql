-- CreateTable
CREATE TABLE IF NOT EXISTS "CampaignFinancialSnapshot" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "confirmedOrdersCount" INTEGER NOT NULL DEFAULT 0,
    "confirmedFichas" INTEGER NOT NULL DEFAULT 0,
    "webRevenue" INTEGER NOT NULL DEFAULT 0,
    "sellerRevenue" INTEGER NOT NULL DEFAULT 0,
    "sellerCashRevenue" INTEGER NOT NULL DEFAULT 0,
    "sellerSinpeRevenue" INTEGER NOT NULL DEFAULT 0,
    "partnerRevenue" INTEGER NOT NULL DEFAULT 0,
    "grossRevenue" INTEGER NOT NULL DEFAULT 0,
    "sellerCommissions" INTEGER NOT NULL DEFAULT 0,
    "netRevenue" INTEGER NOT NULL DEFAULT 0,
    "prizeCosts" INTEGER NOT NULL DEFAULT 0,
    "marketingCosts" INTEGER NOT NULL DEFAULT 0,
    "operationalCosts" INTEGER NOT NULL DEFAULT 0,
    "otherCosts" INTEGER NOT NULL DEFAULT 0,
    "totalCosts" INTEGER NOT NULL DEFAULT 0,
    "netProfit" INTEGER NOT NULL DEFAULT 0,
    "marginBps" INTEGER NOT NULL DEFAULT 0,
    "accountsReceivable" INTEGER NOT NULL DEFAULT 0,
    "accountsPayable" INTEGER NOT NULL DEFAULT 0,
    "defaultedUnpaid" INTEGER NOT NULL DEFAULT 0,
    "heldFunds" INTEGER NOT NULL DEFAULT 0,
    "realizedCashProfit" INTEGER NOT NULL DEFAULT 0,
    "collectedTotal" INTEGER NOT NULL DEFAULT 0,
    "paidOutTotal" INTEGER NOT NULL DEFAULT 0,
    "pendingSellerOrdersCount" INTEGER NOT NULL DEFAULT 0,
    "unsettledSellersCount" INTEGER NOT NULL DEFAULT 0,
    "settledSellersCount" INTEGER NOT NULL DEFAULT 0,
    "defaultedSellersCount" INTEGER NOT NULL DEFAULT 0,
    "accountingClosed" BOOLEAN NOT NULL DEFAULT false,
    "lastComputedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CampaignFinancialSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "CampaignFinancialSnapshot_campaignId_key" ON "CampaignFinancialSnapshot"("campaignId");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "CampaignFinancialSnapshot_accountingClosed_updatedAt_idx" ON "CampaignFinancialSnapshot"("accountingClosed", "updatedAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'CampaignFinancialSnapshot_campaignId_fkey'
  ) THEN
    ALTER TABLE "CampaignFinancialSnapshot"
      ADD CONSTRAINT "CampaignFinancialSnapshot_campaignId_fkey"
      FOREIGN KEY ("campaignId") REFERENCES "Campaign"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
