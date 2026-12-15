-- AlterTable
ALTER TABLE "SellerAccountMovement"
ADD COLUMN IF NOT EXISTS "reversedMovementId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "SellerAccountMovement_reversedMovementId_key"
ON "SellerAccountMovement"("reversedMovementId");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'SellerAccountMovement_reversedMovementId_fkey'
  ) THEN
    ALTER TABLE "SellerAccountMovement"
    ADD CONSTRAINT "SellerAccountMovement_reversedMovementId_fkey"
    FOREIGN KEY ("reversedMovementId")
    REFERENCES "SellerAccountMovement"("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
  END IF;
END $$;

-- Backfill historical reversals that stored [REF:<id>] in notes
UPDATE "SellerAccountMovement" rev
SET "reversedMovementId" = orig."id"
FROM "SellerAccountMovement" orig
WHERE rev."type" = 'ADJUSTMENT'
  AND rev."reversedMovementId" IS NULL
  AND rev."notes" ~ '\[REF:[a-zA-Z0-9_-]+\]'
  AND orig."id" = substring(rev."notes" from '\[REF:([a-zA-Z0-9_-]+)\]')
  AND orig."sellerId" = rev."sellerId";
