---
description: Reglas obligatorias de arquitectura, terminología, concurrencia y seguridad para Premiático MVP 1.0
---

# Reglas del Proyecto Premiático

1. **Stack y Arquitectura**
   - Monolito modular: `frontend/` (Next.js App Router con `output: 'export'` estático) y `backend/` (Express + TypeScript strict).
   - **Prohibido** usar SSR, Server Actions o API Routes en Next.js. Toda lógica de negocio reside en Express.
   - **Prohibido** introducir microservicios, workers separados o funcionalidades fuera del ámbito de la plataforma (sin multi-tenancy ni pasarela de tarjetas).

2. **TypeScript y Validación**
   - `strict: true` obligatorio en `frontend/tsconfig.json` y `backend/tsconfig.json`.
   - Toda entrada HTTP en backend y formularios en frontend debe validarse con **Zod**.
   - Manejo centralizado de errores y respuestas estructuradas.

3. **Integridad de Datos y Dominio**
   - **Moneda CRC:** Usar enteros (`Int`) o `Decimal`. **Nunca `Float`**.
   - **Números de 5 dígitos:** Representar como `String` (`VARCHAR(5)`) para conservar ceros iniciales (`00000`–`99999`).
   - **Elegibilidad < 100,000:** Todo el universo `00000`–`99999` es elegible hasta agotar `totalFichas` (`RESERVED + CONFIRMED`).
   - **Política de expiración:** Sesión de reserva `15 min`, pedido `PENDING_PAYMENT` `60 min`; pedidos `UNDER_REVIEW` (con comprobante) **nunca expiran automáticamente** (SLA de revisión admin `24 h`). Rechazo de pago (`REJECTED`) es terminal y libera las fichas.
   - **Bloqueo legal:** No permitir publicar/activar campañas que requieran autorización sin `legalApprovalStatus === 'APPROVED'`.
   - **Migraciones Prisma:** Crear archivos SQL en `backend/prisma/migrations/` y aplicar con `npx prisma migrate deploy` + `npx prisma generate` (evitar `prisma migrate dev` contra Neon por *shadow DB*).
   - **Separación de configuración:** `PaymentSettings` almacena únicamente datos de cobro SINPE Móvil; `SiteSettings` almacena Redes, Web Pública y Empresa/Legal.

4. **Terminología Comercial Obligatoria (Costa Rica)**
   - Producto digital → **Pase** (interno: `DigitalPass`).
   - Participación numerada → **Ficha** (interno: `Participation`).
   - Participaciones incluidas → **Fichas de regalo**.
   - Paquete promocional → **Combo** (interno: `CampaignCombo`).
   - **Prohibido** usar "wallpaper", "sticker", "boleto" o "chance" como terminología principal en textos públicos.

5. **Redis, Resiliencia y Seguridad**
   - Todas las claves en Redis deben usar exclusivamente los prefijos `premiatico:cache:`, `premiatico:rate:` o `premiatico:jobs:`. Nunca borrar o modificar claves ajenas.
   - Configurar `ioredis` con `enableOfflineQueue: false`, `connectTimeout`, `retryStrategy` acotado y logs con *throttling* para garantizar *fail-open* inmediato en `rateLimit` cuando Redis no responda.
   - Configurar límites explícitos de pool en `PrismaPg` (`max`, `idleTimeoutMillis`, `connectionTimeoutMillis`).
   - Nunca almacenar secretos en Git ni registrar contraseñas, tokens o datos bancarios en logs.
   - Registrar `AuditLog` en todas las acciones administrativas críticas.
   - Usar transacciones PostgreSQL (`SELECT ... FOR UPDATE`), restricciones únicas parciales e idempotencia para operaciones concurrentes.
   - Si una operación sube archivos a Cloudflare R2 antes de escribir en PostgreSQL, ejecutar rollback (`deleteObject`) en caso de error de DB para evitar objetos huérfanos.

6. **SOLID, KISS, DRY y Responsive**
   - **Backend:** Separar los módulos en `*.schema.ts`, `*.service.ts` y `*.routes.ts` (sin mezclar Zod, queries Prisma y rutas Express en un mismo archivo monolítico). Reutilizar `createMemoryUpload` para cargas con `multer` y no duplicar middlewares como `requireAdminAuth` al montar routers en `/admin`.
   - **Frontend:** Mantener páginas ligeras extrayendo formularios, modales y pasos de checkout a `frontend/components/`. Todas las vistas administrativas con tablas deben incluir representación en *cards* para móvil (`sm:hidden`) sin scroll horizontal y tabla en desktop (`hidden sm:block overflow-x-auto`).
   - **Estándar de Chips Interactivos y Selectores (UI/UX):** No usar enlaces de texto plano (`Ver ... →`, `Gestionar`, etc.) en tarjetas, encabezados de bloque o filas de tablas; usar **chips interactivos** (`ViewChip` y `NavChip`). En selectores desplegables usar `AppSelect` en lugar de `<select>` nativos.
   - **Estándar de Acciones con Ícono + Tooltip (`ActionIconButton`):**
     - En tablas, tarjetas, galerías, combos, sorteos y listados operativos, las acciones deben renderizarse con `<ActionIconButton />` (solo ícono sin círculo/borde contenedor, con tooltip oscuro flotante al hacer hover o focus).
     - `ActionIconButton` debe usar un grupo nombrado de Tailwind (`group/action` y `group-hover/action:block`) para que ningún contenedor padre con `group` active todos los tooltips simultáneamente.
     - **Separación estricta entre datos y acciones:** nunca mezclar contadores o texto dentro de los botones de acción (ej. mostrar `8 fichas` como dato en la celda/tarjeta y el ícono `<Eye />` aparte para inspeccionar).
     - En filas editables inline (como el esquema de comisiones), reservar siempre el espacio de las acciones (`Descartar`, `Guardar`) renderizando los `<ActionIconButton />` como `disabled` cuando no hay cambios, evitando desplazamientos horizontales entre filas.
   - **Steppers y Controles Numéricos (`PercentStepper`):** Para porcentajes y ajustes incrementales en UI, usar `<PercentStepper />` en lugar de spinners nativos de `<input type="number">`, manteniendo `.no-spinner` y `!bg-transparent` en el input interno para compatibilidad con modo oscuro.
   - **Validación en Tiempo Real y Sanitización:**
     - Sanitizar y validar entradas tanto en backend (`backend/src/core/input-sanitizers.ts`: `sanitizeText`, `sanitizeMultilineText`, `normalizePhoneCR`) como en frontend (`frontend/lib/form-validators.ts`).
     - Mostrar errores de formulario en tiempo real mediante `<FieldErrorTooltip />` (tooltip flotante con `pointer-events-none`) para no deformar ni desplazar el layout de los formularios.
   - **Enlaces WhatsApp:** Usar `buildWhatsAppUrl` (`frontend/lib/whatsapp.ts`) con formato universal `https://wa.me/...` compatible con app nativa y WhatsApp Web.
   - **Integración Gemini API:** Enviar `GEMINI_API_KEY` mediante header `x-goog-api-key` contra `generativelanguage.googleapis.com` (compatible con claves `AQ.`).
   - **Compatibilidad multi-dispositivo y red local:** `frontend/lib/api.ts` resuelve dinámicamente el host local en desarrollo para pruebas desde móvil en LAN. Optimizar imágenes (`loading="lazy"`, `decoding="async"` / `fetchPriority`), persistir estado recuperable en checkout móvil, y mantener el fallback `Authorization: Bearer` para navegadores con bloqueo de cookies cross-site hasta unificar dominio raíz.
