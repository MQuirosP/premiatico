---
name: module-verification
description: Checklist obligatorio al finalizar cada módulo de Premiático antes de declararlo completado.
---

# Verificación de Módulo — Premiático

Antes de marcar cualquier módulo o fase como completada:

1. **Backend e Integridad:**
   - Módulos estructurados en `*.schema.ts`, `*.service.ts` y `*.routes.ts` (SOLID / KISS) y uso de helpers compartidos (`createMemoryUpload`, `deleteObject` en rollback de R2).
   - Endpoints REST con validación Zod en body, params y query, sin doble ejecución de `requireAdminAuth`.
   - Errores centralizados (incluyendo `MulterError`) y logs estructurados (sin datos sensibles).
   - Auditoría (`AuditLog`) en mutaciones administrativas.
   - Transacciones e idempotencia en operaciones de reserva, pedido, pago y notificación.
2. **Frontend y Responsive:**
   - Compatible con `output: 'export'` (sin `cookies()`, `headers()`, Server Actions ni API Routes).
   - Páginas desacopladas en subcomponentes reutilizables; tablas admin con vista *cards* en móvil (`sm:hidden`) y tabla en desktop (`hidden sm:block`).
   - Terminología oficial (`Pase`, `Ficha`, `Fichas de regalo`, `Combo`) y formato de moneda en CRC (`₡`).
   - **Estándar de Chips, Acciones e Inputs (UI/UX):** Usar `ViewChip` / `NavChip` para navegación e inspección, `AppSelect` en lugar de `<select>` nativos, `ActionIconButton` (solo ícono + tooltip aislado con `group/action`, sin mezclar datos numéricos dentro del botón y reservando espacio en filas inline), `PercentStepper` para porcentajes y `FieldErrorTooltip` para validación en tiempo real sin deformar formularios.
   - **Sanitización:** Validar y sanitizar entradas en frontend (`form-validators.ts`) y backend (`input-sanitizers.ts`).
   - **Configuración separada:** Verificar que ajustes de cobro SINPE vayan en `PaymentSettings` y ajustes públicos/legales en `SiteSettings`.
3. **Pruebas y Compilación:**
   - Ejecutar `npx tsc --noEmit` en `backend/` y `frontend/`.
   - Ejecutar pruebas automatizadas del módulo (priorizando integración real con PostgreSQL para transacciones y concurrencia).
   - Ejecutar build (`npm run build`) en `backend/` y `frontend/`.
4. **Control de Cambios y Checklist:**
   - Actualizar `docs/CHECKLIST.md` marcando las tareas completadas.
   - Proponer mensaje de commit en inglés siguiendo Conventional Commits (`feat:`, `fix:`, `chore:`, `docs:`, `test:`).
