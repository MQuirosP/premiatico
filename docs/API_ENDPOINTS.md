# Referencia Completa de Endpoints — Premiático API

**Prefijo base:** `/api/v1`

- **Formato estándar de respuesta:**
  - Éxito: `{ "success": true, "data": ... }` (salvo descargas binarias como `stamped-pass`).
  - Error: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... } }`.

---

## 1. Salud del Servicio

| Método | Ruta | Auth / Rate Limit | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/health` | Público | Verifica estado del servicio (`premiatico-api`). |

---

## 2. Endpoints Públicos

### Campañas y Números (`/api/v1/campaigns`)

| Método | Ruta | Auth / Rate Limit | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/campaigns` | Público | Lista campañas `ACTIVE` con portada, combos activos, premios y progreso (caché Redis `15 s` + `Cache-Control`). |
| `GET` | `/api/v1/campaigns/winners` | Público | Lista ganadores recientes publicados para el portal público (caché Redis `15 s` + `Cache-Control`). |
| `GET` | `/api/v1/campaigns/:slug` | Público | Obtiene el detalle público de una campaña por `slug` (caché Redis `15 s` + `Cache-Control`). |
| `POST` | `/api/v1/campaigns/:id/numbers/check` | Público · `60 req/min` | Valida disponibilidad de un arreglo de números en modo manual. |
| `GET` | `/api/v1/campaigns/:id/numbers/search` | Público · `60 req/min` | Busca números disponibles por últimos 2 dígitos (`?suffix=XX&limit=12`). |

### Reservas Temporales (`/api/v1/reservations`)
>
> Todos los endpoints de `/reservations` pasan por `rateLimit` (`30 req/min`) y `verifyTurnstile`.

| Método | Ruta | Auth / Rate Limit | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/reservations` | Público + Turnstile · `30 req/min` | Crea una `ReservationSession` (aleatoria o manual) y bloquea fichas temporalmente. |
| `POST` | `/api/v1/reservations/:id/regenerate` | Público + `sessionToken` | Regenera los números reservados de la sesión (hasta `maxNumberChanges`). |
| `POST` | `/api/v1/reservations/:id/add-inverse` | Público + `sessionToken` | Agrega al carrito el número inverso si la campaña lo habilita (`enableInverseNumbers`). |
| `POST` | `/api/v1/reservations/:id/cancel` | Público + `sessionToken` | Cancela la sesión de reserva y libera las fichas reservadas. |

### Pedidos Públicos (`/api/v1/orders`)
>
> Protegido por `rateLimit` (`20 req/min`).

| Método | Ruta | Auth / Rate Limit | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/orders` | Público (`sessionToken`) · `20 req/min` | Convierte una `ReservationSession` en un `Order` (`PENDING_PAYMENT`) con `accessToken`. |
| `POST` | `/api/v1/orders/lookup` | Público · `20 req/min` | Consulta órdenes de un cliente por correo o teléfono (`{ identifier }`), sin exponer `accessToken`. |
| `GET` | `/api/v1/orders/:publicReference` | Público (`?token=...`) · `20 req/min` | Obtiene el detalle privado de una orden validando `accessToken`. |
| `GET` | `/api/v1/orders/:publicReference/stamped-pass` | Público (`?token=...` o `?dl=...` o header `x-order-token`) | Descarga la imagen PNG estampada con el pase y número(s) (`?number=...`). |
| `POST` | `/api/v1/orders/:publicReference/cancel` | Público (`accessToken`) · `20 req/min` | Anula una orden en `PENDING_PAYMENT` y libera sus fichas. |

### Pagos SINPE Públicos (`/api/v1/payments`)
>
> Protegido por `rateLimit` (`15 req/min`). Archivos permitidos: JPG, PNG, WEBP o PDF (máx. `5 MB`, validado por MIME y *magic bytes*).

| Método | Ruta | Auth / Rate Limit | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/payments/orders/:publicReference/proof` | Público (`accessToken`) · `15 req/min` | Sube comprobante SINPE (`multipart/form-data`: `proof`, `accessToken`), pasa la orden a `UNDER_REVIEW`. |
| `POST` | `/api/v1/payments/orders/:publicReference/proof-by-customer` | Público (`identifier`) · `15 req/min` | Permite subir comprobante desde `/pedido` validando coincidencia de correo o teléfono mientras no haya vencido `expiresAt`. |

### Soporte y Redes Sociales (`/api/v1/support`)

| Método | Ruta | Auth / Rate Limit | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/support/info` | Público · `60 req/min` | Combina `PaymentSettings` y `SiteSettings` (`supportWhatsapp`, `facebookUrl`, `instagramUrl`, `publicHero*`, `company*`, caché Redis `60 s` + `Cache-Control`). |

---

## 3. Integración B2B Partner (`/api/v1/partner`)
>
> Requiere autenticación de servidor (`requirePartnerAuth`) y `rateLimit` (`120 req/min`).

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/v1/partner/campaigns` | Lista campañas activas disponibles para emisión B2B. |
| `POST` | `/api/v1/partner/orders` | Emite e instantáneamente confirma una orden y sus fichas desde el canal Partner. |
| `POST` | `/api/v1/partner/orders/:publicReference/cancel` | Anula una orden Partner y libera sus fichas. |

---

## 4. Autenticación Unificada (`/api/v1/admin/auth`)

| Método | Ruta | Auth / Rate Limit | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/auth/login` | Público · `10 req / 15 min` | Inicia sesión (`SUPER_ADMIN`, `OPERATOR`, `SELLER`), emite cookie `httpOnly` + `{ admin, token }`. |
| `POST` | `/api/v1/admin/auth/logout` | `requireAdminAuth` | Revoca el `jti` en Redis (`premiatico:auth:blacklist:*`) y limpia la cookie. |
| `GET` | `/api/v1/admin/auth/me` | `requireAdminAuth` | Devuelve el perfil del usuario autenticado (`id`, `name`, `email`, `role`, etc.). |
| `POST` | `/api/v1/admin/auth/change-password` | `requireAdminAuth` | Cambia la contraseña propia verificando `currentPassword`. |
| `POST` | `/api/v1/admin/auth/complete-tour` | `requireAdminAuth` | Marca como completado el tour guiado de creación de campañas (`hasCompletedCampaignTour`). |

---

## 5. Portal de Vendedores (`/api/v1/admin/seller`)
>
> Accesible para usuarios autenticados con rol `SELLER` (y staff autorizado por `sellerPortalRouter`).

| Método | Ruta | Descripción |
| :--- | :--- | :--- |
| `GET` | `/api/v1/admin/seller/campaigns` | Lista campañas activas habilitadas para el POS del vendedor. |
| `POST` | `/api/v1/admin/seller/orders` | Crea una venta POS (`CASH` confirmada al instante, o `SINPE_MOVIL` con QR y enlace `trackingUrl`). |
| `POST` | `/api/v1/admin/seller/orders/:publicReference/proof` | Permite al vendedor subir o tomar foto del comprobante SINPE desde su terminal. |
| `GET` | `/api/v1/admin/seller/orders` | Lista paginada por cursor (`limit`, `cursor`) de las órdenes emitidas por el vendedor. |
| `GET` | `/api/v1/admin/seller/account` | Resumen de caja, saldo actual y movimientos paginados por cursor del vendedor. |

---

## 6. Panel Administrativo (`/api/v1/admin/*`)
>
> Todas las rutas bajo esta sección requieren `requireAdminAuth` + `requireAdminRole('SUPER_ADMIN', 'OPERATOR')`, salvo las indicadas explícitamente como solo `SUPER_ADMIN`.

### Dashboard, Órdenes, Clientes y Auditoría (`adminDashboardRouter`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/dashboard` | Staff | Métricas ejecutivas: KPIs, `cashAndSellers` (saldos/cobros/pagos y Top 5 por SQL), `salesBreakdownToday` por canal y medio de pago, `activeCampaignsOverview` y `operationsAlerts`. |
| `GET` | `/api/v1/admin/orders` | Staff | Listado paginado de órdenes. |
| `GET` | `/api/v1/admin/customers` | Staff | Listado paginado de clientes con búsqueda `pg_trgm`, filtros (`orderFilter`, `campaignId`), ordenamiento (`sortBy`) y conteo `totalMatching`. |
| `GET` | `/api/v1/admin/customers/:id/orders` | Staff | Detalle bajo demanda de órdenes y fichas activas de un cliente. |
| `PATCH` | `/api/v1/admin/customers/:id` | Staff | Edita datos del cliente (`fullName`, `phone`, `email`) y registra auditoría `CUSTOMER_UPDATED`. |
| `GET` | `/api/v1/admin/audit` | Staff | Historial paginado por cursor de `AuditLog`. |
| `POST` | `/api/v1/admin/orders/:id/cancel` | Staff | Anula una orden (incluyendo órdenes de vendedor/partner), libera fichas y reversa movimientos si aplica. |

### Gestión de Campañas (`/api/v1/admin/campaigns`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/campaigns/cover-upload` | Staff | Sube y optimiza imagen de portada/galería a WebP (`sharp`, máx. `8 MB`) en R2. |
| `GET` | `/api/v1/admin/campaigns` | Staff | Lista todas las campañas para administración. |
| `POST` | `/api/v1/admin/campaigns` | Staff | Crea una nueva campaña en estado `DRAFT`. |
| `GET` | `/api/v1/admin/campaigns/:id` | Staff | Obtiene el detalle completo de una campaña (premios, combos, galería, progreso). |
| `GET` | `/api/v1/admin/campaigns/:id/orders` | Staff | Lista órdenes de una campaña paginadas por cursor (`limit`, `cursor`). |
| `PATCH` | `/api/v1/admin/campaigns/:id` | Staff | Actualiza datos, estado legal, portada/galería o `allowManualSelection` de una campaña. |
| `POST` | `/api/v1/admin/campaigns/:id/publish` | Staff | Publica la campaña (`ACTIVE`), exigiendo aprobación legal y al menos un combo activo. |
| `POST` | `/api/v1/admin/campaigns/:id/pause` | Staff | Pausa una campaña activa (`PAUSED`). |
| `POST` | `/api/v1/admin/campaigns/:id/close` | Staff | Cierra la campaña para nuevas ventas (`CLOSED`). |
| `POST` | `/api/v1/admin/campaigns/:id/evaluate-winner` | Staff | Evalúa el número ganador principal (modo `SINGLE_WINNER`) y genera `DrawWinner`. |
| `POST` | `/api/v1/admin/campaigns/:id/reset-evaluation` | `SUPER_ADMIN` | Revierte la evaluación principal de la campaña. |
| `DELETE` | `/api/v1/admin/campaigns/:id` | `SUPER_ADMIN` | Elimina una campaña en borrador/sin órdenes confirmadas y limpia sus assets. |

### Categorías (`/api/v1/admin/categories`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/categories` | Staff | Lista categorías de campañas (`?activeOnly=true` opcional). |
| `POST` | `/api/v1/admin/categories` | Staff | Crea una nueva categoría normalizada en el catálogo. |
| `PATCH` | `/api/v1/admin/categories/:id` | Staff | Renombra o activa/desactiva una categoría existente. |

### Premios y Sorteos Individuales (`/api/v1/admin/prizes`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/prizes` | Staff | Crea uno o un lote de premios (`CampaignPrize`) con reglas de elegibilidad. |
| `POST` | `/api/v1/admin/prizes/batch-daily` | Staff | Genera una serie diaria de premios entre `startDate` y `endDate` a la hora indicada. |
| `PATCH` | `/api/v1/admin/prizes/:id` | Staff | Actualiza reglas, fecha `drawAt` o detalles de un premio. |
| `DELETE` | `/api/v1/admin/prizes/:id` | Staff | Elimina un premio que aún no haya sido evaluado. |
| `GET` | `/api/v1/admin/prizes/:id/eligible-summary` | Staff | Audita y devuelve el resumen de participantes/fichas elegibles para ese premio. |
| `POST` | `/api/v1/admin/prizes/:id/evaluate-winner` | Staff | Evalúa un número ganador específico para ese premio. |
| `POST` | `/api/v1/admin/prizes/:id/draw-random` | Staff | Realiza sorteo aleatorio criptográfico entre los participantes elegibles del premio. |
| `POST` | `/api/v1/admin/prizes/:id/reset` | `SUPER_ADMIN` | Revierte el resultado de un premio evaluado. |
| `POST` | `/api/v1/admin/prizes/:id/notify-email` | Staff | Envía notificación por correo electrónico al ganador del premio. |

### Ganadores (`/api/v1/admin/winners`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/winners` | Staff | Lista ganadores registrados (filtrable por `?campaignId=...`). |
| `PATCH` | `/api/v1/admin/winners/:id/delivery` | Staff | Actualiza estado de entrega del premio (`PENDING`, `NOTIFIED`, `DELIVERED`) y notas. |

### Pases Digitales (`/api/v1/admin/passes`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/passes` | Staff | Lista todas las plantillas de `DigitalPass`. |
| `POST` | `/api/v1/admin/passes/upload` | Staff | Sube una imagen/PDF de pase digital (`multipart/form-data`) directo a R2. |
| `POST` | `/api/v1/admin/passes/generate-preview` | Staff | Genera vista previa de pase mediante IA (Gemini) sin guardar aún. |
| `POST` | `/api/v1/admin/passes/save-generated` | Staff | Guarda en R2 y BD un pase generado con IA. |
| `POST` | `/api/v1/admin/passes/signed-upload` | Staff | Genera URL firmada de subida directa a R2 para un pase. |
| `POST` | `/api/v1/admin/passes` | Staff | Registra un `DigitalPass` a partir de un `fileKey` ya subido a R2. |
| `PATCH` | `/api/v1/admin/passes/:id` | Staff | Actualiza nombre, descripción o estado activo de un pase. |
| `GET` | `/api/v1/admin/passes/:id/preview` | Staff | Descarga/previsualiza el archivo original del pase desde R2. |
| `GET` | `/api/v1/admin/passes/:id/preview-stamped` | Staff | Genera vista previa PNG estampada con número de prueba vía `sharp` + SVG. |
| `DELETE` | `/api/v1/admin/passes/:id` | Staff | Elimina o desactiva un pase digital. |

### Combos (`/api/v1/admin/combos`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/combos` | Staff | Crea un combo de campaña con precio, cantidad de pases/fichas y pases vinculados. |
| `PATCH` | `/api/v1/admin/combos/:id` | Staff | Edita un combo existente o su estado `isActive`. |
| `DELETE` | `/api/v1/admin/combos/:id` | Staff | Elimina un combo (si no tiene órdenes asociadas). |

### Pagos y Revisión SINPE (`/api/v1/admin/payments`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/payments` | Staff | Lista pagos paginados por cursor (`?status=&campaign=&channel=&q=&limit=&cursor=`) con URLs firmadas de comprobantes. |
| `POST` | `/api/v1/admin/payments/:id/approve` | Staff | Aprueba atómicamente pagos `UNDER_REVIEW` (o `PENDING` exigiendo `reviewNotes` >= 4 caracteres), confirma fichas y envía correo. |
| `POST` | `/api/v1/admin/payments/:id/proof` | Staff | Adjunta comprobante (`multipart/form-data`: `proof`) a un pago `PENDING` o `UNDER_REVIEW` y protege fichas. |
| `POST` | `/api/v1/admin/payments/:id/reject` | Staff | Rechaza un pago (`PENDING` o `UNDER_REVIEW`), marca la orden `REJECTED`, libera fichas (`RELEASED`) y notifica por correo. |

### Configuración SINPE y Sitio (`/api/v1/admin/settings`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/settings/payment` | Staff | Obtiene la configuración actual de SINPE Móvil (`PaymentSettings`). |
| `PUT` | `/api/v1/admin/settings/payment` | `SUPER_ADMIN` | Actualiza datos SINPE, registra auditoría (`PAYMENT_SETTINGS_UPDATED`) e invalida caché de soporte. |
| `GET` | `/api/v1/admin/settings/site` | Staff | Obtiene redes sociales, configuración de Web Pública y datos de Empresa y Legal (`SiteSettings`). |
| `PUT` | `/api/v1/admin/settings/site` | `SUPER_ADMIN` | Actualiza `SiteSettings`, registra auditoría (`SITE_SETTINGS_UPDATED`) e invalida caché de soporte. |

### Almacenamiento (`/api/v1/admin/storage`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/storage/signed-image-upload` | Staff | Genera URL firmada de subida a R2 para imágenes de campañas o premios. |

### Usuarios Administrativos y Vendedores (`/api/v1/admin/users`)
>
> Todas las rutas requieren `SUPER_ADMIN`.

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/users` | `SUPER_ADMIN` | Lista usuarios (`SUPER_ADMIN`, `OPERATOR`, `SELLER`) sin exponer `passwordHash`. |
| `POST` | `/api/v1/admin/users` | `SUPER_ADMIN` | Crea un nuevo usuario y opcionalmente registra fondo de caja inicial si es `SELLER`. |
| `PATCH` | `/api/v1/admin/users/:id` | `SUPER_ADMIN` | Actualiza nombre, usuario, rol, estado activo o comisión base (`defaultCommissionBps`). |
| `POST` | `/api/v1/admin/users/:id/reset-password` | `SUPER_ADMIN` | Restablece la contraseña de otro usuario. |

### Vendedores, Comisiones y Caja (`/api/v1/admin/sellers`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/sellers/commissions` | Staff | Lista la matriz de comisiones configuradas por vendedor y campaña. |
| `PUT` | `/api/v1/admin/sellers/commissions` | `SUPER_ADMIN` | Crea o actualiza una regla de comisión específica (`SellerCampaignCommission`). |
| `DELETE` | `/api/v1/admin/sellers/commissions/:sellerId/:campaignId` | `SUPER_ADMIN` | Elimina una regla de comisión específica. |
| `GET` | `/api/v1/admin/sellers/reports` | Staff | Reporte consolidado de ventas, comisiones y saldos por vendedor (filtrable por fecha `from`/`to` y campaña). |
| `GET` | `/api/v1/admin/sellers/:id/account` | Staff | Estado de cuenta y movimientos de caja paginados por cursor de un vendedor. |
| `POST` | `/api/v1/admin/sellers/:id/movements` | Staff | Registra un movimiento manual en caja (`OPENING_FUND`, `FUND_RETURN`, `COLLECTION`, `PAYOUT`, `ADJUSTMENT`). |
| `POST` | `/api/v1/admin/sellers/:id/movements/:movementId/reverse` | Staff | Reversa un movimiento manual mediante un contra-asiento contable auditable (`ORDER_REVERSAL` / `ADJUSTMENT`). |
| `GET` | `/api/v1/admin/sellers/settlements/overview` | Staff | Resumen global de campañas `OPEN` (por liquidar) y `SETTLED` (cerradas contablemente) desde `CampaignFinancialSnapshot`. |
| `GET` | `/api/v1/admin/sellers/settlements` | Staff | Detalle por vendedor para liquidación de una campaña (`?campaignId=...`). |
| `POST` | `/api/v1/admin/sellers/settlements` | Staff | Registra una liquidación (`SETTLE`) o bloqueo por impago (`DEFAULT_BLOCK`) para `(campaignId, sellerId)`. |
| `POST` | `/api/v1/admin/sellers/settlements/:settlementId/reverse` | Staff | Reversa una liquidación previa y sus movimientos contables asociados. |

### Finanzas (`/api/v1/admin/finance`)

| Método | Ruta | Rol | Descripción |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/finance/campaigns/index` | Staff | Índice liviano de campañas con su estado de cierre contable (`accountingClosed`) para selectores. |
| `GET` | `/api/v1/admin/finance/campaigns` | Staff | Resumen financiero (Devengado + Conciliación de Caja desde `CampaignFinancialSnapshot`); admite `?campaignId=` para consultar una sola campaña. |
| `POST` | `/api/v1/admin/finance/campaigns/:campaignId/expenses` | `SUPER_ADMIN` | Registra un gasto (`PRIZE`, `MARKETING`, `OPERATIONAL`, `OTHER`) en una campaña. |
| `DELETE` | `/api/v1/admin/finance/expenses/:expenseId` | `SUPER_ADMIN` | Elimina un gasto registrado en una campaña. |
