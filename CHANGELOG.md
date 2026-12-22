# Changelog

Todos los cambios notables de **Premiático** se documentan en este archivo.

## [1.7.0] - 2026-12-22

### Agregado

- **Tabla Acumuladora Financiera (`CampaignFinancialSnapshot`)**:
  - Nuevo modelo en Prisma (`20261222133000_add_campaign_financial_snapshot`) que consolida por campaña ingresos por canal, comisiones, costos, cuentas por cobrar, comisiones por pagar, saldo incobrable, caja neta realizada y estado de cierre contable (`accountingClosed`).
  - Nuevo servicio `backend/src/modules/finance/campaign-snapshot.service.ts` con refresco dirigido ante eventos financieros y lectura O(1) con backfill automático.
- **Liquidaciones Independientes por Campaña y Vendedor (`Por liquidar` vs. `Liquidados`)**:
  - Nuevo endpoint `GET /api/v1/admin/sellers/settlements/overview` respaldado por `CampaignFinancialSnapshot`.
  - Soporte completo para liquidar campañas `CLOSED` y `COMPLETED`, anular órdenes no confirmadas pendientes en campañas cerradas/completadas y generar **Acta Contable de Liquidación (PDF)** (`downloadSettlementCertificatePdf`) tanto en administración como en `/admin/mi-caja`.
- **Filtro Progresivo Dependiente (`DependentPeriodFilter`) y Catálogo Dedicado (`/admin/categorias`)**:
  - Nuevo componente reutilizable `frontend/components/admin/dependent-period-filter.tsx` que inicia las vistas limpias sin totales globales mezclados y habilita el rango de fechas únicamente tras seleccionar campaña o vendedor.
  - Nueva ruta `/admin/categorias` bajo **Catálogo y Clientes**, removiendo la pestaña `Catálogo` de `/admin/configuracion` (con redirección automática desde `?tab=catalogo`).

### Cambiado

- **Menú Lateral Consolidado y Renombrado de Registros del Sistema (`/admin`)**:
  - Reorganización del sidebar administrativo en 4 accesos directos diarios y 3 submenús colapsables (**Catálogo y Clientes**, **Finanzas y Caja**, **Sistema**).
  - Centralización de **Reportería Contable** dentro de `/admin/finanzas?tab=reportes` y renombrado de `/admin/auditoria` a **Registros del sistema** (solo bitácora técnica del servidor).
- **Finanzas por Campaña y Refinamiento `/frontend-design`**:
  - Nuevo endpoint liviano `GET /api/v1/admin/finance/campaigns/index` y soporte `?campaignId=` en `GET /api/v1/admin/finance/campaigns`.
  - Reemplazo de tarjetas repetitivas en `/admin/finanzas` por 2 paneles contables estructurados (**Estado de resultados** + **Conciliación de caja**), etiquetas en Sentence case, eliminación de siglas/paréntesis en selectores y mejoras de UX en caja, sorteos Flash y footer editorial.

## [1.6.1] - 2026-12-19

### Agregado

- **Estándar global de Acciones con Ícono + Tooltip (`ActionIconButton`)**:
  - Nuevo componente `frontend/components/ui/action-icon-button.tsx` sin bordes ni círculos contenedores, con tooltip oscuro flotante aislado mediante grupo nombrado (`group/action` y `group-hover/action:block`) para evitar activación accidental desde contenedores padre.
  - Aplicado de forma uniforme en pedidos/SINPE, vendedores/movimientos, finanzas, clientes, mis ventas, pases, galería de campañas (`CampaignImagesCarousel`), combos, diseño de sorteos y evaluaciones.
  - Separación estricta entre datos y acciones (ej. conteo de fichas mostrado como dato aparte del ícono `<Eye />`).
- **Control numérico `PercentStepper`**:
  - Nuevo componente `frontend/components/ui/percent-stepper.tsx` con botones `-` / `+`, `.no-spinner` y fondo transparente compatible con modo oscuro (`!bg-transparent`), aplicado en el esquema de comisiones de `/admin/vendedores`.
  - Espacio reservado en `SellerBaseCommissionRow` con acciones `Descartar` y `Guardar` deshabilitadas cuando no hay cambios para evitar desplazamientos horizontales entre filas.
- **Validación en tiempo real y sanitización (`FieldErrorTooltip`, `form-validators.ts`, `input-sanitizers.ts`)**:
  - Nuevos helpers de sanitización y normalización de teléfonos CR/correos en backend (`backend/src/core/input-sanitizers.ts`) y frontend (`frontend/lib/form-validators.ts`).
  - Nuevo componente `frontend/components/ui/field-error-tooltip.tsx` con validación en tiempo real sin deformar la altura de los formularios.

### Cambiado

- **UX Mobile-first y Red Local**:
  - Vistas de *Pedidos y revisión SINPE*, *Conciliación de pedidos y SINPE*, *Kardex de vendedores* y comprobantes públicos optimizadas para móvil sin scroll horizontal ni deformaciones tras subir comprobantes.
  - Soporte en `frontend/lib/api.ts` para resolver dinámicamente el host de API en desarrollo al probar desde dispositivos móviles en la red local.
  - Enlaces de WhatsApp unificados en `frontend/lib/whatsapp.ts` mediante `https://wa.me/...`.
- **Documentación y Reglas para Agentes**:
  - Actualizados `.agent/rules/premiatico-rules.md`, `.agent/skills/module-verification/SKILL.md` y `README.md` con los estándares de diseño UI/UX (`ActionIconButton`, `PercentStepper`, `FieldErrorTooltip`, separación datos/acciones y responsive móvil).

## [1.6.0] - 2026-12-17

### Agregado

- **Web Pública rediseñada y configurable (`SiteSettings`)**:
  - Nuevo modelo `SiteSettings` en Prisma (`20261217150500_split_site_settings`) separado de `PaymentSettings`, con endpoints `GET/PUT /api/v1/admin/settings/site` y nueva pestaña **Web Pública** en `/admin/configuracion` (título/subtítulo del Hero, paleta de acento `cobalt` | `emerald` | `slate` y toggles de bloques visibles).
  - Hero editorial asimétrico con componente interactivo `HeroPassPreview` (*"Probar otras fichas"*), franja compacta de 3 pasos (*¿Cómo funciona?*), catálogo adaptativo (vista destacada para 1 campaña activa o grid de 2/3 columnas) y barra de progreso con estado cualitativo (**Participación abierta**, **¡Avanzando rápido!**, **¡Últimas fichas!**).
- **Páginas Legales y Datos de Empresa Editables**:
  - Nuevas rutas públicas `/condiciones-de-compra`, `/reglas-de-promociones` y `/privacidad` adaptadas a Costa Rica (Ley N.° 7472 y Ley N.° 8968) con impresión/PDF y navegación cruzada.
  - Nueva pestaña **Empresa y Legal** en `/admin/configuracion` para editar nombre comercial, razón social, cédula jurídica, domicilio, correo corporativo y sitio web; enlaces integrados en el Footer, `/campana` y `/checkout`.
- **Subtítulo opcional en Campañas (`Campaign.subtitle`)**:
  - Migración `20261217145500_add_campaign_subtitle` y soporte en creación/edición de campañas (en la misma fila que el título) y visualización en portada (`/`) y detalle (`/campana`).
- **Auditoría y Reportes Contables (`/admin/auditoria`)**:
  - Filtros avanzados de auditoría, pestaña de reportes (**Resumen Contable**, **Conciliación de Pedidos y SINPE** con exportación CSV UTF-8, y **Estado de cuenta por vendedor** ordenado del movimiento más reciente al más antiguo con saldo acumulado), exportación PDF formal y relación explícita de reversos (`reversedMovementId`).
- **Portal de Vendedor y POS (`/admin/vender`, `/admin/mis-ventas`, `/admin/mi-caja`)**:
  - Filtros avanzados en *Mis Ventas*, confirmación en tiempo real de comprobante recibido con cuenta regresiva, selección explícita de combo por defecto (`Seleccioná un combo`), rotación de números aleatorios, precio completo de combo para números inversos, botón de cancelar/limpiar borrador y sincronización de preferencia de tema (`themePreference`) en PostgreSQL + `localStorage`.
- **Componente `AppSelect`**:
  - Reemplazo global de `<select>` nativos por `AppSelect` accesible y consistente entre navegadores desktop y móviles (Android/iOS).

### Cambiado

- **Ganadores recientes (`/ganadores` y `GET /api/v1/campaigns/winners`)**: Ordenados por fecha programada del sorteo (`drawAt` descendente), mostrando la fecha real del sorteo, nombres de premios limpios sin sufijo `(DD/MM)` y talón con forma de ticket perforado para el número ganador.
- **Búsqueda de números por terminación (`fichas.service.ts` y `NumberPicker`)**: Muestreo uniforme en todo el rango (`0xxxx`–`9xxxx`) antes de ordenar los 12 resultados, más texto contextual del botón (**"Otros terminados en XX"** tras la primera consulta, reiniciándose al cambiar terminación o iniciar una nueva compra).
- **Footer simplificado**: Eliminados enlaces duplicados del header, dejando la marca, enlaces legales, redes sociales y acceso administrativo en una sola fila.

### Corregido

- **Generación de pases con Gemini API (`pass-generator.service.ts`)**: Envío de `GEMINI_API_KEY` mediante header `x-goog-api-key` con `generativelanguage.googleapis.com`, compatible con el formato actual de claves `AQ.` de Google AI Studio.
- **Login (`/admin/login`)**: Alineación del botón de revelar contraseña dentro del campo sin interferir con gestores como Samsung Pass.
- **Formato de montos negativos en CRC**: Corrección del signo negativo en saldos y movimientos (`-₡X`).

## [1.5.0] - 2026-12-14

### Agregado

- **Dashboard Ejecutivo (`/admin` y `GET /api/v1/admin/dashboard`)**:
  - Alertas operativas accionables (comprobantes SINPE por revisar, sorteos listos para evaluar, entregas pendientes y próximo sorteo).
  - Bloque **Cajas y Vendedores** dimensionado para alto volumen mediante consulta SQL agregada con `DISTINCT ON ("sellerId")` (totales de por recoger, cobrado/pagado, por pagar en comisiones, conteos globales y Top 5 con chips directos **`Cobrar`** / **`Pagar`**).
  - Gráfico de **Dona** para **Ingresos Hoy por Canal y Medio** (`Web · SINPE Móvil`, `Vendedores · Efectivo`, `Vendedores · SINPE` y `Aliados / Partner`) con porcentaje por segmento y pills resumen (`Total SINPE hoy` y `Total Efectivo hoy`).
  - Bloque **Salud de Campañas Activas** con barra de progreso de fichas vendidas, recaudación, gastos/comisiones y utilidad estimada.
- **Centro de Sorteos y Pases y Fichas**:
  - Selector de vista **`Lista | Cards`** con persistencia en `localStorage` (`usePersistedViewMode`), iniciando por defecto en vista **Lista** compacta en `/admin/sorteos` y `/admin/pases`.
  - Tarjeta **Spotlight** (`NextDrawSpotlight`) en `/admin/sorteos` con cuenta regresiva en vivo (`HH:MM:SS`) para el próximo sorteo a evaluar y acceso directo a **Ver elegibles**.
- **Clientes escalable (`/admin/clientes` y `GET /api/v1/admin/customers`)**:
  - Filtros por estado de compra (`ALL`, `WITH_CONFIRMED`, `WITH_PENDING`, `NO_ORDERS`) y por campaña, ordenamiento (`recent`, `oldest`, `name_asc`, `name_desc`, `most_orders`), selector de tamaño de página (`20/50/100`), conteo `totalMatching` y exportación **CSV** (UTF-8 BOM).
  - Nuevo endpoint `GET /api/v1/admin/customers/:id/orders` para cargar órdenes y fichas bajo demanda al abrir el modal.
- **Índices de escala en PostgreSQL (`20261214170000_add_scale_indexes`)**:
  - Índices B-Tree compuestos en `Participation`, `Order`, `Customer`, `CampaignPrize`, `AdminUser`, `DigitalPass` y `SellerAccountMovement`.
  - Extensión `pg_trgm` con índices GIN (`gin_trgm_ops`) en `Customer(fullName, phone, email)` y `Order(publicReference)` para acelerar búsquedas `ILIKE '%texto%'`.
- **Estándar UI/UX de Chips Interactivos**:
  - Componente `NavChip` en `frontend/components/ui/view-chip.tsx` y regla obligatoria registrada en `.agent/rules/premiatico-rules.md` y `.agent/skills/module-verification/SKILL.md`.

### Cambiado

- **Optimización de Finanzas (`finance.service.ts`)**: Reemplazado el filtrado en memoria de órdenes confirmadas por `prisma.order.groupBy({ by: ['campaignId', 'channel'] })`.
- **Flujo directo de liquidación a vendedores (`/admin/vendedores` y `/admin/mi-caja`)**: Deep-link por query params (`?tab=cash&sellerId=...&action=COLLECTION|PAYOUT`), preselección automática según signo del saldo, chips `Cobrar` / `Pagar` en reportes y mensajes aclaratorios de efectivo vs comisión SINPE.
- **Sincronización de Skeletons (`frontend/components/ui/skeleton.tsx`)**: Actualizados `DashboardSkeleton` y `DrawsCenterSkeleton` para reflejar los nuevos diseños.

### Corregido

- **Spotlight en cuenta regresiva (`NextDrawSpotlight`)**: Ocultado el botón redundante `Ver detalle` mientras el sorteo está programado, dejando únicamente `Ver elegibles` hasta que llegue la hora de evaluar (`Ir a evaluar`).

## [1.4.1] - 2026-12-08

### Agregado

- **Capa de caché compartida 100 % en Redis (`premiatico:cache:*`)**:
  - Helpers `getOrSetRedisJson`, `deleteRedisCacheKeys` y `deleteRedisCacheByPrefix` en `backend/src/core/redis.ts` con coalescencia de promesas en vuelo (`inFlightCacheLoads`) para prevenir *cache stampede* sin retener datos en memoria L1.
  - Caché de `15 s` para `GET /api/v1/campaigns`, `GET /api/v1/campaigns/winners` y `GET /api/v1/campaigns/:slug` con invalidación automática ante mutaciones administrativas.
  - Caché de URLs firmadas de Cloudflare R2 en `getSignedDownloadUrl()` (`r2:signed:*`, TTL `min(50 % de expiración, 1800 s)`).
  - Cabeceras HTTP `Cache-Control: public, max-age=10, stale-while-revalidate=20` en rutas públicas de catálogo y soporte.
- **Pool de PostgreSQL configurable**:
  - Variables de entorno `DB_POOL_MAX` (default `25`, `5..100`) y `DB_POOL_TIMEOUT_MS` (default `10000`, `1000..30000`) conectadas a `PrismaPg`.
- **Documentación**:
  - Referencia completa de endpoints en `docs/API_ENDPOINTS.md` y actualización de parámetros de despliegue/Redis en `docs/DEPLOYMENT_AND_BACKUPS.md`.

### Cambiado

- **Migración de caché de soporte (`GET /api/v1/support/info`)**: Reemplazado el caché en memoria L1 (`supportCache`) por Redis (`support:info`, TTL `60 s`) con invalidación distribuida vía `clearPublicSupportCache()`.

## [1.4.0] - 2026-12-07

### Agregado

- **Asistente Premiático (`SupportBotWidget`)**:
  - Bot de consultas rápidas 100 % determinístico (costo \$0) montado fuera del footer en páginas públicas (oculto en `/checkout`, `/admin` y `/vendedor`).
  - Detección automática de correo electrónico o teléfono CR de 8 dígitos para consultar fichas y estado de pedidos reales vía `POST /api/v1/orders/lookup`, con paginación de 4 en 4 y enlace directo `/pedido?q=...` que precarga la búsqueda.
  - Nuevo endpoint público `GET /api/v1/support/info` (caché en memoria de 60 s) con datos SINPE, redes sociales y WhatsApp de soporte.
  - Enlace híbrido a WhatsApp (`whatsapp://send` en escritorio con fallback automático a `https://wa.me/...` si la app no está instalada) y botón de copia rápida del número.
- **Resiliencia y Gestión de Comprobantes SINPE**:
  - Subida directa verificada por cliente desde `/pedido` sin `accessToken` (`POST /api/v1/payments/orders/:publicReference/proof-by-customer`) validando correo/teléfono coincidente mientras la reserva esté vigente.
  - En `/admin/pedidos` (pestaña **Pendientes**): botón **Adjuntar** (`POST /api/v1/admin/payments/:id/proof`) para subir comprobantes enviados por WhatsApp y botón **Aprobar con nota** para confirmar pagos `PENDING` exigiendo referencia bancaria/nota obligatoria (`reviewNotes`).
  - Modal de confirmación para **Rechazar** pagos en `/admin/pedidos`, evitando rechazos accidentales en un clic.
- **Redes Sociales y Overlay de Espera (`CampaignWaitOverlay`)**:
  - Campos opcionales `facebookUrl` e `instagramUrl` en `PaymentSettings` (migración `20261207211000_add_social_links_to_payment_settings`).
  - Overlay con fondo difuminado (*"En breve la nueva campaña"*) en `/` cuando no hay campañas activas y en `/campana` cuando no hay fichas disponibles o la campaña cerró, con enlaces a Facebook, Instagram, WhatsApp, `/pedido` y acceso discreto `<Lock />` hacia `/admin`.
  - Íconos de Facebook e Instagram en `SiteFooter` cuando están configurados.

### Cambiado

- **Rediseño por categorías en `/admin/configuracion`**: Reorganizado en 5 pestañas (`Apariencia`, `Pagos SINPE`, `Redes y Soporte`, `Catálogo` y `Seguridad y Equipo`), con vista previa dual (**Checkout Web** | **QR / Vendedor**) y modo lectura automático para roles distintos a `SUPER_ADMIN`.
- **Alineación de datos SINPE en flujo de Vendedor**: `SellerSinpeQrCard` y `PendingSinpeOrderCard` ahora muestran banco (`receiverBank`), instrucciones y nota de detalle (`detailNotice`).
- **Estandarización de encabezados en `/admin`**: Nuevo componente compartido `AdminPageHeader` con ícono consistente en todas las pantallas del panel (corrigiendo además *"stickers digitales"* → *"pases digitales"* en `/admin/pases`).

### Corregido

- **Verificación de sesión en `AdminLayout`**: Se reemplazó `<AdminShellSkeleton />` por un verificador neutro (*"Verificando sesión..."*) para no mostrar la silueta del panel antes de redirigir a `/admin/login`.

## [1.3.0] - 2026-12-03

### Agregado

- **Operación independiente de Vendedores, Comisiones y Caja (`SELLER`)**:
  - Nuevos valores `AdminRole.SELLER`, `OrderChannel.SELLER` y `PaymentMethod.CASH`, conservando la integración B2B `PARTNER` como eventualidad.
  - Nuevos modelos `SellerCampaignCommission` y `SellerAccountMovement` (`OPENING_FUND`, `FUND_RETURN`, `CASH_SALE`, `SINPE_COMMISSION`, `COLLECTION`, `PAYOUT`, `ORDER_REVERSAL`, `ADJUSTMENT`), con migración `20261202190000_add_sellers_commissions_ledger_finance`.
  - Terminal POS (`/admin/vender`) para ventas en efectivo o **SINPE Móvil con QR** apuntando a `/pedido?ref=...&token=...`, botones individuales de **Copiar** (teléfono destino, monto exacto, referencia `PRM-XXXXXXXX`), carga/foto de comprobante en terminal y envío de datos al WhatsApp del cliente (`order.customer.phone`).
  - Vistas propias del vendedor (`/admin/mis-ventas` y `/admin/mi-caja`) y panel administrativo (`/admin/vendedores`) para reportes por vendedor, esquema de comisiones por campaña/vendedor, fondo de caja, cobros, giros/pagos y **reverso seguro de movimientos manuales** (`POST /api/v1/admin/sellers/:id/movements/:movementId/reverse`).
- **Panel Financiero Costo / Ganancia / Sorteo (`/admin/finanzas`)**:
  - Modelo `CampaignExpense` (`PRIZE`, `MARKETING`, `OPERATIONAL`, `OTHER`) y módulo `/api/v1/admin/finance` para calcular ingresos brutos (Web, Vendedores, Partner), comisiones, ingresos netos, costos y ganancia neta por campaña.
- **Selección Manual e Híbrida de Números (`2` a `5` dígitos)**:
  - Campo `Campaign.allowManualSelection` (migración `20261203125000_add_campaign_allow_manual_selection`) con interruptor por campaña en el asistente y formulario de creación.
  - Endpoints `POST /api/v1/campaigns/:id/numbers/check` y `GET /api/v1/campaigns/:id/numbers/search?suffix=XX` para validación en vivo y búsqueda por **últimos 2 dígitos** sin exponer tablero completo.
  - Componente reutilizable `<NumberPicker />` (**Input Search + Selector tipo Time**) integrado en el modal público (`PackageFichasModal`) y en el POS del vendedor (`/admin/vender`), con modo híbrido (*completar restantes al azar*).
- **Edición de Clientes y Paginación por Cursor (20 en 20)**:
  - Endpoint `PATCH /api/v1/admin/customers/:id` con `AuditLog` (`CUSTOMER_UPDATED`), aviso de duplicados, buscador y modal de edición en `/admin/clientes`.
  - Helpers `parseCursorPagination` / `sliceCursorPage` y `<CursorPagination />` aplicados (20 registros por página) en Pedidos, Clientes, Órdenes de Campaña, Mis Ventas y Movimientos de Caja, con filtros en servidor.

### Cambiado

- **Login unificado (`/admin/login`):** Se eliminó la etiqueta "Admin" del inicio de sesión y se configuró menú dinámico y aislamiento RBAC por rol (`SUPER_ADMIN`, `OPERATOR`, `SELLER`).
- **Portal público (`/pedido`):** Tarjeta `PendingSinpeOrderCard` al abrir un pedido pendiente por QR con botones de copiar, carga directa de comprobante y botón rápido de WhatsApp hacia el SINPE receptor.

### Corregido

- Ajuste responsive de la tabla en `/admin/pedidos` para laptops de 15.6" y agregado filtro por canal/vendedor.
- Contraste en modo oscuro en tarjetas de Finanzas, Vendedores y Mi Caja, y formato de montos negativos (`-₡...`).
- Unificación de cálculo de inversos en modo manual dentro de `sellers.service.ts`.

## [1.2.0] - 2026-11-19

### Agregado

- **Guarda de fecha y reversión en `SINGLE_WINNER`**:
  - Bloqueo de evaluación de campañas `SINGLE_WINNER` antes de `drawAt ?? endAt` (`assertCampaignDrawTimeReached`).
  - Endpoint `POST /api/v1/admin/campaigns/:id/reset-evaluation` y botón **Revertir evaluación** con registro en `AuditLog`.
- **Series diarias y Sorteos Flash con motor de elegibilidad (`prize-eligibility.ts`)**:
  - Creación de series diarias por rango de fechas (`POST /api/v1/admin/prizes/batch-daily`).
  - Soporte de dinámicas `FLASH` también dentro de campañas `SINGLE_WINNER` sin cerrar la campaña principal.
  - Criterios configurables por premio/flash: monto mínimo (`PER_ORDER` o acumulado `CUSTOMER_TOTAL`), mínimo de fichas, ventana de compra (`purchaseFrom` / `purchaseUntil`), combo requerido, canal (`WEB` / `PARTNER`) y peso en tómbola (`PER_TICKET` / `PER_CUSTOMER`).
  - Previsualización en vivo de elegibles (`GET /api/v1/admin/prizes/:id/eligible-summary`).
- **Tabla exclusiva de ganadores y seguimiento (`DrawWinner`)**:
  - Nueva tabla `DrawWinner` con historial de evaluaciones y estado de entrega (`PENDING_CONTACT`, `CONTACTED`, `SCHEDULED`, `DELIVERED`, `UNCLAIMED`, `REVERTED`) administrable desde `GET /api/v1/admin/winners` y `PATCH /api/v1/admin/winners/:id/delivery`.
  - Migración `20261119143000_add_categories_and_draw_winners` con backfill de ganadores existentes.
- **Catálogo estandarizado de categorías (`CampaignCategory`)**:
  - Endpoints `GET/POST/PATCH /api/v1/admin/categories` con normalización de `slug` anti-duplicados y gestión en `/admin/configuracion`.
- **Experiencia Admin y Portal Público**:
  - Nuevo **Centro de Sorteos** (`/admin/sorteos`) separado de la construcción de campañas, con desbloqueo automático por reloj en vivo, evaluación en 1 paso y pestaña **Seguimiento de entregas**.
  - Asistente unificado de 5 pasos (`CampaignWizard`) para crear y editar campañas (`General y Fechas`, `Fichas y Modalidad`, `Apariencia y Galería`, `Combos y Pases`, `Diseño de Sorteos`).
  - Nueva página pública `/ganadores` (y enlace en `SiteHeader`) con los últimos 5 ganadores verificados (`GET /api/v1/campaigns/winners`), sin exponer datos personales de clientes.
  - Bloque **Premios y Sorteos Flash** activos y anuncio de subcampaña en vivo en `CampaignCountdown` dentro de `/campana`.

### Corregido

- Mapeo dark mode en `globals.css` para pills `bg-indigo-50`, `bg-sky-50` y `bg-teal-50`.
- Acceso rápido **Nueva campaña** en `/admin` enlazado directo al asistente (`/admin/campanas?new=1`).
- Conservación de la fecha oficial de la campaña en `CampaignCountdown` cuando existe una subcampaña flash en juego.

## [1.1.0] - 2026-11-13

### Agregado

- **Múltiples premios y sorteos por campaña (`CampaignPrize`)**:
  - Creación por lotes (`quantity`), edición y eliminación segura desde `/admin/campanas/detalle`.
  - Evaluación manual por número (`POST /api/v1/admin/prizes/:id/evaluate-winner`) y sorteo aleatorio criptográfico entre chances confirmados (`POST /api/v1/admin/prizes/:id/draw-random`, con opción de permitir o evitar ganadores repetidos).
  - Bloqueo de evaluación antes de la fecha/hora programada (`drawAt`) tanto en backend como en UI admin.
  - Reversión de evaluación (`POST /api/v1/admin/prizes/:id/reset`) con registro en `AuditLog`.
  - Notificación al ganador por correo (`POST /api/v1/admin/prizes/:id/notify-email`), enlace directo a WhatsApp (`wa.me`), Web Share nativo del navegador y `mailto:`.
- **Correos enriquecidos y estampado dinámico de pases/chances (`sharp` + SVG vectorial)**:
  - Correo **COMPRA RECIBIDA** (`PROOF_RECEIVED`) al subir comprobante SINPE y **PAGO CONFIRMADO** (`PAYMENT_CONFIRMED`) al aprobar el pago, con plantilla HTML y adjuntos PNG inline (`cid:`).
  - Estampado vectorial independiente de fuentes del sistema sobre la imagen del pase ligado a la campaña, más descarga directa del pase estampado con el código de pedido (`GET /api/v1/orders/:publicReference/stamped-pass`).
- **Herramientas admin y pruebas**:
  - Vista previa (`GET /api/v1/admin/passes/:id/preview`) y prueba de estampado (`GET /api/v1/admin/passes/:id/preview-stamped`) en `/admin/pases`.
  - Prueba unitaria de estampado (`backend/tests/chance-card.test.ts`, llevando la suite a `6` archivos y `15/15` pruebas).

### Cambiado

- **Privacidad pública**: Se ocultó la cantidad disponible en barras de progreso públicas y el desglose interno de premios en `/campana`.
- **Portal `/pedido`**: Vista agrupada por campaña con resumen superior del cliente, contadores (`Activas`, `Finalizadas`, `Pendientes`) y estado en español.
- **Descarga de pases**: Se preservó la extensión original del archivo en R2 (`Content-Disposition`) y se restringió la descarga únicamente a pagos `APPROVED`.

### Corregido

- Normalización de dimensiones base y overlay SVG en `sharp` para evitar errores de composición (`Image to composite must have same dimensions or smaller`).
- Resolución automática de URL pública de frontend (`FRONTEND_URL` / `*.workers.dev`) y backend (`BACKEND_URL`) en enlaces de correos.
- Eliminación de emoji en mensajes externos de ganador para evitar caracteres rotos en handoffs de SO/navegador.

## [1.0.0] - 2026-11-12

### Agregado

- **MVP 1.0 completo**: API REST en Express + TypeScript + Prisma + Neon PostgreSQL + Redis + Cloudflare R2 y frontend estático en Next.js + Tailwind CSS.
- **Gestión de campañas**:
  - Creación y edición de campañas con imagen de portada (`POST /api/v1/admin/campaigns/cover-upload`), fecha de cierre (`endAt`), fecha y referencia de sorteo (`drawAt`, `drawReference`).
  - Gate de autorización legal y publicación/pausa/cierre/eliminación de borradores.
  - Vista de detalle administrativo (`/admin/campanas/detalle?id=...`) con combos, pases vinculados y órdenes participantes.
  - Evaluación automática de sorteo y ganador (`POST /api/v1/admin/campaigns/:id/evaluate-winner`) respetando la cantidad de dígitos asignada a la campaña (2 a 5 dígitos) y mostrando el detalle completo del ganador.
- **Pases digitales y combos**:
  - Carga directa de pases digitales (`POST /api/v1/admin/passes/upload`), vinculación a combos y borrado/desactivación segura.
- **Portal público y checkout SINPE Móvil**:
  - Header persistente, footer con acceso discreto al panel administrativo y tarjetas de combos destacadas.
  - Banner con cuenta regresiva en vivo hacia el sorteo (`drawAt`).
  - Reserva concurrente de números con regeneración controlada, carga de comprobante SINPE Móvil y consulta de pedidos activos por correo electrónico o teléfono (`POST /api/v1/orders/lookup`).
- **Revisión SINPE y auditoría**:
  - Tabla de pedidos en `/admin/pedidos` con filtros por estado, badges de campaña/chances y visor modal de comprobante.
  - Historial de auditoría en `/admin/auditoria` con paginación por cursor (`cursor`, `nextCursor`, `hasMore`) y barra lateral fija.
- **Pruebas automatizadas**:
  - Suites Vitest para autenticación, campañas, concurrencia de reservas, aprobación/rechazo de pagos y carga de pases digitales.
