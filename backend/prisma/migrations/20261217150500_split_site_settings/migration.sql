-- CreateTable
CREATE TABLE "SiteSettings" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "facebookUrl" TEXT,
    "instagramUrl" TEXT,
    "publicHeroTitle" TEXT,
    "publicHeroSubtitle" TEXT,
    "publicAccentTheme" TEXT NOT NULL DEFAULT 'cobalt',
    "publicShowHeroPass" BOOLEAN NOT NULL DEFAULT true,
    "publicShowHowItWorks" BOOLEAN NOT NULL DEFAULT true,
    "companyBrandName" TEXT,
    "companyLegalName" TEXT,
    "companyLegalId" TEXT,
    "companyAddress" TEXT,
    "companyEmail" TEXT,
    "companyWebsite" TEXT,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);

-- Copy existing non-payment settings from PaymentSettings before dropping columns
INSERT INTO "SiteSettings" (
    "id",
    "facebookUrl",
    "instagramUrl",
    "publicHeroTitle",
    "publicHeroSubtitle",
    "publicAccentTheme",
    "publicShowHeroPass",
    "publicShowHowItWorks",
    "updatedById",
    "createdAt",
    "updatedAt"
)
SELECT
    'default',
    "facebookUrl",
    "instagramUrl",
    "publicHeroTitle",
    "publicHeroSubtitle",
    "publicAccentTheme",
    "publicShowHeroPass",
    "publicShowHowItWorks",
    "updatedById",
    "createdAt",
    "updatedAt"
FROM "PaymentSettings"
WHERE "id" = 'default'
ON CONFLICT ("id") DO NOTHING;

-- AlterTable
ALTER TABLE "PaymentSettings" DROP COLUMN "facebookUrl",
DROP COLUMN "instagramUrl",
DROP COLUMN "publicAccentTheme",
DROP COLUMN "publicHeroSubtitle",
DROP COLUMN "publicHeroTitle",
DROP COLUMN "publicShowHeroPass",
DROP COLUMN "publicShowHowItWorks";

-- AddForeignKey
ALTER TABLE "SiteSettings" ADD CONSTRAINT "SiteSettings_updatedById_fkey" FOREIGN KEY ("updatedById") REFERENCES "AdminUser"("id") ON DELETE SET NULL ON UPDATE CASCADE;
