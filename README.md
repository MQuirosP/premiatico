# Premiático

**¡Más fichas, más emoción!**

Plataforma digital para gestionar campañas promocionales con premios en Costa Rica (CRC), combos de pases digitales, motor de fichas con dígitos dinámicos según el tamaño de la campaña (2 a 5 dígitos, desde `00`–`99` hasta `00000`–`99999`), reservas concurrentes, checkout SINPE Móvil y dashboard administrativo.

## Arquitectura

- `frontend/`: Next.js (App Router, exportación estática desplegada en Cloudflare Workers Assets con Wrangler), React, TypeScript strict, Tailwind CSS, React Hook Form, Zod y TanStack Query.
- `backend/`: Node.js LTS, Express, TypeScript strict, Prisma ORM (Neon PostgreSQL), Redis (aislado con prefijos `premiatico:*`), Cloudflare R2, Resend y Pino (desplegado en Render).
- `docs/`: Documentación técnica, checklist de fases, estrategia de concurrencia y respaldo manual.

## Funcionalidades principales

- **Portal público**:
  - Portada editable desde administración (`SiteSettings`) con hero asimétrico, muestra interactiva de pase digital, franja de 3 pasos, catálogo adaptativo (1/2/3 columnas), barra de progreso cualitativa y cuenta regresiva en vivo hacia el sorteo (`drawAt`).
  - Páginas legales (`/condiciones-de-compra`, `/reglas-de-promociones`, `/privacidad`) alimentadas dinámicamente con los datos corporativos configurados en administración, y sección `/ganadores` ordenada por fecha de sorteo (`drawAt`) con talón tipo ticket.
  - Overlay de espera (*"En breve la nueva campaña"*) con acceso a Facebook, Instagram, WhatsApp, consulta de fichas y acceso discreto a `/admin`.
  - Selección de combos de pases digitales, reserva temporal con rotación/selección manual y búsqueda por últimos 2 dígitos, checkout SINPE Móvil con carga de comprobante y consulta agrupada de pedidos/fichas (`/pedido`).
  - **Asistente Premiático**: widget flotante 100 % determinístico para consultas rápidas de fichas, pedidos, campañas activas, instrucciones SINPE y enlace híbrido a WhatsApp.
- **Panel administrativo (`/admin`)**:
  - Campañas: creación/edición con título, subtítulo opcional, portada y fecha/referencia de sorteo, autorización legal, combos con pases digitales vinculados, gestión de múltiples premios/sorteos individuales (`CampaignPrize`) con evaluación por número, sorteo aleatorio, bloqueo previo a `drawAt`, reversión y notificación a ganadores.
  - Pases digitales: carga directa de archivos (JPG, PNG, WEBP, PDF), vista previa firmada, prueba de estampado vectorial, generación de tema con Gemini API (`x-goog-api-key`) y eliminación/desactivación segura.
  - Pedidos y pagos SINPE: filtros por estado, visor modal de comprobante, modal de confirmación para rechazos, adjunto de comprobante o aprobación directa con nota en órdenes pendientes, y envío automático de correos **Compra recibida** / **Pago confirmado** con pases y fichas estampados vía `sharp` + SVG vectorial.
  - Configuración (`/admin/configuracion`): Apariencia (persistida en DB y `localStorage`), Web Pública, Empresa y Legal, Pagos SINPE (con vista previa Checkout Web y QR Vendedor), Redes y Soporte, y Seguridad/Equipo.
  - Catálogo y Clientes: Categorías de campañas (`/admin/categorias`), Pases y Fichas (`/admin/pases`) y Clientes (`/admin/clientes`).
  - Finanzas y Caja: Finanzas por campaña y Reportería Contable (`/admin/finanzas`, con snapshot acumulador `CampaignFinancialSnapshot`, Estado de resultados + Conciliación de caja y exportación CSV/PDF), Vendedores, Caja y Liquidaciones independientes (`/admin/vendedores`, con pestañas *Por liquidar* / *Liquidados* y Actas PDF), además del terminal POS (`/admin/vender`), *Mis Ventas* y *Mi Caja*.
  - Registros del sistema (`/admin/auditoria`): bitácora técnica y operativa de eventos registrados en el servidor.

## Reglas de desarrollo

1. TypeScript `strict: true` obligatorio en frontend y backend.
2. Toda la lógica de negocio reside en `backend/` (el frontend es 100% estático, desplegable con `npm --prefix frontend run deploy`).
3. Moneda en CRC representada en enteros (`Int`) o `Decimal`, nunca `Float`.
4. Números de participación almacenados como `String` (2 a 5 dígitos según `totalFichas`).
5. Terminología comercial obligatoria: **Pase**, **Ficha**, **Fichas de regalo**, **Combo**.
6. Separación estricta entre `PaymentSettings` (solo SINPE Móvil) y `SiteSettings` (Web Pública, Redes, Empresa y Legal).
7. Estándares UI/UX de componentes: `ActionIconButton` (solo ícono sin círculo + tooltip aislado), `PercentStepper` para porcentajes, `FieldErrorTooltip` para validación en tiempo real sin deformar formularios, `AppSelect` para selectores y tarjetas móviles (`sm:hidden`) sin scroll horizontal.
8. Sanitización y validación de entradas compartida entre frontend (`frontend/lib/form-validators.ts`) y backend (`backend/src/core/input-sanitizers.ts`).

## Documentación

- [Guía Operativa (Administradores, Operadores y Vendedores)](./docs/GUIA_OPERATIVA.md)
- [Referencia completa de Endpoints API](./docs/API_ENDPOINTS.md)
- [Historial de cambios (CHANGELOG)](./CHANGELOG.md)
- [Checklist de implementación por fases](./docs/CHECKLIST.md)
