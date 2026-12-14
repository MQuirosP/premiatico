-- Índices B-Tree para consultas operativas, reportes y paginación a escala
CREATE INDEX IF NOT EXISTS "AdminUser_role_isActive_idx" ON "AdminUser"("role", "isActive");
CREATE INDEX IF NOT EXISTS "CampaignPrize_campaignId_winnerEvaluatedAt_drawAt_idx" ON "CampaignPrize"("campaignId", "winnerEvaluatedAt", "drawAt");
CREATE INDEX IF NOT EXISTS "DigitalPass_isActive_kind_createdAt_idx" ON "DigitalPass"("isActive", "kind", "createdAt");
CREATE INDEX IF NOT EXISTS "Customer_createdAt_id_idx" ON "Customer"("createdAt", "id");
CREATE INDEX IF NOT EXISTS "Customer_fullName_idx" ON "Customer"("fullName");
CREATE INDEX IF NOT EXISTS "Order_status_createdAt_idx" ON "Order"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "Order_campaignId_status_channel_idx" ON "Order"("campaignId", "status", "channel");
CREATE INDEX IF NOT EXISTS "Participation_orderId_status_idx" ON "Participation"("orderId", "status");
CREATE INDEX IF NOT EXISTS "Participation_status_reservedUntil_idx" ON "Participation"("status", "reservedUntil");

DROP INDEX IF EXISTS "SellerAccountMovement_sellerId_createdAt_idx";
CREATE INDEX IF NOT EXISTS "SellerAccountMovement_sellerId_createdAt_id_idx" ON "SellerAccountMovement"("sellerId", "createdAt", "id");

-- Extensión pg_trgm e índices GIN para acelerar búsquedas ILIKE '%texto%' en Clientes y Pedidos
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS "Customer_fullName_trgm_idx" ON "Customer" USING GIN ("fullName" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Customer_phone_trgm_idx" ON "Customer" USING GIN ("phone" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Customer_email_trgm_idx" ON "Customer" USING GIN ("email" gin_trgm_ops);
CREATE INDEX IF NOT EXISTS "Order_publicReference_trgm_idx" ON "Order" USING GIN ("publicReference" gin_trgm_ops);
