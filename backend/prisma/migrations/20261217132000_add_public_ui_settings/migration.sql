-- AlterTable
ALTER TABLE "PaymentSettings" ADD COLUMN     "publicAccentTheme" TEXT NOT NULL DEFAULT 'cobalt',
ADD COLUMN     "publicHeroSubtitle" TEXT,
ADD COLUMN     "publicHeroTitle" TEXT,
ADD COLUMN     "publicShowHeroPass" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "publicShowHowItWorks" BOOLEAN NOT NULL DEFAULT true;
