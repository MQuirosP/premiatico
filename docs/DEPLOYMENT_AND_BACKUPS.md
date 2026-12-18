# Despliegue y Respaldos Manuales — Premiático MVP 1.0

## 1. Despliegue de Backend (`premiatico-a6bg.onrender.com` en Render)

- **Root Directory:** `backend`
- **Build Command:** `npm ci --include=dev && npx prisma generate && npm run build`
- **Start Command:** `npx prisma migrate deploy && npm run start`
- **Health Check Path:** `/api/v1/health`
- **Variables de entorno obligatorias:** Ver `.env.example` (`DATABASE_URL`, `REDIS_URL`, `SESSION_SECRET`, `CORS_ORIGIN`, `R2_*`, `RESEND_API_KEY`, `EMAIL_FROM`, `TURNSTILE_SECRET_KEY`).
- **Variables opcionales de rendimiento (Pool PostgreSQL):** `DB_POOL_MAX` (default `25`, rango `5..100`) y `DB_POOL_TIMEOUT_MS` (default `10000`, rango `1000..30000`).

### Migración inicial en Neon PostgreSQL

Tras ejecutar `npx prisma migrate dev --name init` o `prisma migrate deploy`, asegurarse de que el índice único parcial esté aplicado en PostgreSQL:

```sql
CREATE UNIQUE INDEX IF NOT EXISTS "Participation_active_number_unique"
ON "Participation" ("campaignId", "number")
WHERE "status" IN ('RESERVED', 'CONFIRMED');
```

## 2. Despliegue de Frontend (`premiatico` en Cloudflare Workers)

- **URL actual:** `https://premiatico.mquirosp78.workers.dev` (Worker con assets estáticos de Next.js).
- **Root Directory:** `frontend`
- **Wrangler Config:** `frontend/wrangler.jsonc` (`name: "premiatico"`, `compatibility_date: "2026-11-19"`, `assets.directory: "./out"`, `not_found_handling: "404-page"`)
- **Build Command:** `npm --prefix frontend run build` (exporta a `frontend/out`)
- **Deploy Command:** `npm --prefix frontend run deploy` (ejecuta `build` + `npx wrangler deploy`; o `npm --prefix frontend run deploy:only` si ya está compilado)
- **Variables de entorno (`.env.production`):**
  - `NEXT_PUBLIC_API_URL=https://premiatico-a6bg.onrender.com/api/v1`
  - `NEXT_PUBLIC_SITE_URL=https://premiatico.com`
  - `NEXT_PUBLIC_TURNSTILE_SITE_KEY=<site-key>`

## 3. Aislamiento de Redis (Render)

Todas las claves generadas por Premiático utilizan estrictamente:

- `premiatico:cache:` — Caché compartido 100 % en Redis (sin caché L1 en memoria, con coalescencia de promesas en vuelo):
  - `campaigns:public:*` (TTL `15 s`, invalidado al mutar campañas).
  - `support:info` (TTL `60 s`, invalidado al actualizar ajustes de pago/soporte).
  - `r2:signed:*` (TTL `min(50 % de expiración, 1800 s)` para descargas firmadas sin `downloadFileName`).
- `premiatico:rate:`
- `premiatico:jobs:`

Nunca ejecutar `FLUSHALL` ni `FLUSHDB` sobre la instancia compartida.

## 4. Procedimiento de Respaldo Manual a Cloudflare R2

1. Exportar respaldo lógico consistente de Neon PostgreSQL:

   ```bash
   pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f premiatico-backup-$(date +%Y%m%d-%H%M%S).dump
   ```

2. Generar hash SHA-256 de verificación de integridad:

   ```bash
   sha256sum premiatico-backup-*.dump > premiatico-backup.sha256
   ```

3. Subir ambos archivos al bucket privado de Cloudflare R2 bajo `backups/{campaignId}/` o `backups/full/`.
4. Verificar descarga e integridad periódicamente con `pg_restore --list` y `sha256sum -c`.
