# Guía Operativa de Premiático

Esta guía explica en lenguaje sencillo cómo usar la plataforma **Premiático** según tu rol dentro del equipo: **Administrador**, **Operador** o **Vendedor**.

---

## 1. Roles y accesos en el sistema

| Rol | Qué puede hacer | Dónde trabaja |
| :--- | :--- | :--- |
| **Super Admin / Administrador** | Configura la plataforma, crea campañas y pases, gestiona usuarios, comisiones, caja y liquidaciones, ejecuta sorteos y revisa finanzas y auditoría. | Todo `/admin` |
| **Operador** | Revisa y aprueba/rechaza comprobantes SINPE, atiende pedidos pendientes, consulta fichas, apoya en sorteos y entregas de premios. | `/admin/pedidos`, `/admin/sorteos`, consultas |
| **Vendedor** | Registra ventas en efectivo o SINPE Móvil desde el punto de venta, consulta sus pedidos y revisa su caja, comisiones y liquidaciones cerradas. | `/admin/vender`, `/admin/mis-ventas`, `/admin/mi-caja` |

> [!TIP]
> Si un usuario es desactivado (por ejemplo, por cierre de cuenta o bloqueo por incumplimiento en caja), su sesión se revoca de inmediato y no podrá ingresar ni registrar ventas.

---

## 2. Guía para Administradores

### 2.1 Configuración general (`/admin/configuracion`)

Desde aquí se controla todo lo que ve el público y cómo opera el negocio:

1. **Apariencia**: tema claro u oscuro del panel administrativo.
2. **Web Pública**: título y subtítulo principal, paleta de acento, mostrar u ocultar el pase interactivo de prueba y la franja *"¿Cómo funciona?"*. Los cambios se sincronizan de forma automática en la web pública.
3. **Empresa y Legal**: nombre comercial, cédula/razón social, correo y textos legales que alimentan automáticamente las páginas `/condiciones-de-compra`, `/reglas-de-promociones` y `/privacidad`.
4. **Pagos SINPE**: número SINPE, titular, banco e instrucciones. Incluye vista previa tanto para el checkout web como para el QR de vendedor.
5. **Redes y Soporte**: enlaces de WhatsApp, Facebook e Instagram visibles en portada y en el pie de página.
6. **Catálogo**: creación y administración de categorías de campañas.
7. **Seguridad y Equipo**: cambio de contraseña personal, creación de administradores, operadores y vendedores, edición de roles, activación/desactivación y restablecimiento de contraseñas.

### 2.2 Pases Digitales (`/admin/pases`)

Antes de activar una campaña conviene tener listo su pase digital:

- Subí el diseño base (JPG, PNG, WEBP o PDF).
- Probá el estampado vectorial para confirmar que el número de ficha y los datos del comprador se lean con claridad.
- Podés usar el generador de tema con IA para adaptar colores al diseño del pase.

### 2.3 Campañas (`/admin/campanas`)

1. **Crear o editar campaña**: definí título, subtítulo opcional, categoría, slug URL, cantidad de fichas (`totalFichas`, de 2 a 5 dígitos), fecha de cierre de ventas (`closesAt`) y fecha/hora del sorteo principal (`drawAt`).
2. **Combos**: configurá los paquetes de fichas (pase + fichas + fichas de regalo + precio en CRC).
3. **Edición con ventas cerradas (`CLOSED`)**:
   - Que las ventas hayan cerrado **no bloquea la edición** si todavía no han concluido todos los sorteos.
   - Podés aplazar la fecha del sorteo, corregir textos o incluso **extender la fecha de cierre de ventas** para reabrir la participación si hace falta.
   - Desde la edición también tenés acceso directo para ver la campaña en la web pública.
4. **Qué ve el público cuando cierran las ventas antes del sorteo**:
   - La campaña sigue visible con la etiqueta **"Ventas cerradas · Esperando sorteo"** (sin permitir nuevas compras, pero permitiendo consultar fichas y ver la cuenta regresiva al sorteo).

### 2.4 Vendedores, Caja y Liquidación por Campaña (`/admin/vendedores`)

Esta sección tiene tres pestañas principales:

#### A. Comisiones y Cajas (vista general)

- **Porcentaje de comisión**: podés definir una comisión base por vendedor y excepciones específicas por campaña usando los controles de porcentaje.
- **Estado de cuenta**: muestra cuánto efectivo tiene pendiente de entregar el vendedor, cuánto se le debe en comisiones, su **saldo neto**, y su **fondo de caja** (garantía/base).

#### B. Movimientos de Caja (abonos y giros parciales)

Dentro de **Caja, Cobros y Pagos → Cuenta corriente y movimientos**, podés ir registrando entregas o pagos parciales sin esperar al cierre:

- **Cobro recibido (`COLLECTION`)**: el vendedor entregó efectivo de sus ventas a la administración.
- **Pago de comisión (`COMMISSION_PAYOUT`)**: la administración le pagó comisiones ganadas al vendedor.
- **Fondo de caja (`FUND_ADD` / `FUND_RETURN`)**: entrega o devolución de fondo/garantía.
- **Ajuste (`ADJUSTMENT`)**: corrección manual con nota obligatoria.
- **Campaña imputada**: podés asociar cada movimiento manual a una campaña específica para que la liquidación de esa campaña lo descuente automáticamente.
- **Reversar movimiento**: si te equivocaste en un monto o tipo, usá el botón de reverso; nunca se borra el historial, se crea un asiento inverso auditable.

#### C. Liquidación Definitiva por Campaña (cierre formal)

Cuando una campaña termina (o si necesitás hacer un corte formal anticipado mientras sigue activa), ingresá a **Caja, Cobros y Pagos → Liquidación por campaña**:

1. Elegí la campaña a liquidar.
2. Revisá por cada vendedor:
   - **Ventas confirmadas** (desglosadas en Efectivo y SINPE).
   - **Comisión ganada**.
   - **Movimientos previos** ya registrados para esa campaña (cobros o pagos parciales).
   - **Saldo neto de campaña**:
     - **Positivo (ej. `+₡45 000`)**: el vendedor tiene efectivo que debe entregar a la administración.
     - **Negativo (ej. `-₡12 000`)**: la administración debe pagarle esa comisión al vendedor (por ejemplo, cuando vendió todo por SINPE).
     - **En cero (`₡0`)**: las cuentas de esa campaña ya están cuadradas.
3. **Acciones disponibles**:
   - **Liquidar campaña (`SETTLE`)**: registra el cierre oficial de la campaña para ese vendedor y genera el movimiento contable de cierre (`COLLECTION` si entregó efectivo o `COMMISSION_PAYOUT` si se le pagó) para dejar esa campaña en cero.
     - *Nota sobre liquidación anticipada*: el sistema permite liquidar incluso si la campaña sigue `ACTIVE`. Si después de liquidar el vendedor vuelve a confirmar ventas en esa misma campaña, la fila pasará a estado **Reabierta (`REOPENED`)** mostrando únicamente la diferencia nueva pendiente.
   - **Bloquear por impago / faltante (`DEFAULT_BLOCK`)**: usalo si el vendedor no entregó el dinero recaudado, hubo un faltante o robo. Esta acción:
     1. **Desactiva al vendedor inmediatamente** (`isActive = false`), bloqueando su acceso al sistema y al POS.
     2. Registra la liquidación en estado **Bloqueada / Incumplimiento (`DEFAULTED`)** dejando constancia del **monto no pagado (`unpaidAmount`)**, **sin inventar un cobro falso** en caja.
     3. Permite indicar opcionalmente cuánto **fondo de caja** se retuvo o devolvió.
   - **Revertir liquidación (`REVERSED`)**: si hubo un error o el vendedor finalmente pagó y se regularizó el caso, podés revertir la liquidación con un motivo obligatorio. Esto revierte el asiento de cierre (si existía) y te permite volver a liquidar correctamente o reactivar al usuario desde Configuración.

### 2.5 Centro de Sorteos y Entregas (`/admin/sorteos`)

- Seleccioná la campaña y el premio a evaluar.
- Podés ingresar el número ganador oficial (ej. referencia JPS) o ejecutar sorteo aleatorio cuando corresponda.
- El sistema bloquea la evaluación antes de la fecha/hora programada (`drawAt`) para evitar errores.
- Si hace falta corregir un resultado antes de cerrar, podés revertir la evaluación y volver a evaluar.
- Desde la misma vista se lleva el control de **notificación y entrega de premios** a cada ganador.

### 2.6 Finanzas (`/admin/finanzas`) y Auditoría (`/admin/auditoria`)

- **Finanzas**: registrá gastos operativos/premios por campaña para conocer la **utilidad neta real** (recaudación confirmada menos comisiones y gastos).
- **Auditoría y Reportes**: consultá el historial de acciones administrativas, exportá conciliaciones de pedidos/SINPE en CSV (UTF-8) y descargá estados de cuenta en PDF.

---

## 3. Guía para Operadores

### 3.1 Pedidos y Revisión SINPE (`/admin/pedidos`)

Tu flujo principal es verificar los pagos de los clientes para liberar sus fichas:

1. **Filtrar**: usá la barra superior para filtrar por campaña, canal/vendedor o estado (**En revisión SINPE**, **Pendientes**, **Aprobados**, **Rechazados SINPE**, **Anulados**).
2. **Revisar comprobante**: abrí el visor del comprobante adjunto, verificá el monto, la referencia y la fecha contra la cuenta bancaria SINPE configurada.
3. **Aprobar pago**:
   - Al aprobar, el sistema confirma las fichas del cliente y envía automáticamente el correo **Pago confirmado** con los pases digitales estampados.
4. **Rechazar comprobante**:
   - Usá el botón de rechazo e indicá un motivo claro (ej. *"Comprobante borroso"*, *"Monto incompleto"*, *"Referencia ya utilizada"*). Las fichas se liberan para que puedan volver a comprarse o el cliente reintente.
5. **Órdenes pendientes sin comprobante**:
   - Podés adjuntar un comprobante manualmente, aprobar directamente dejando una nota de respaldo (si verificaste el ingreso por otro medio), o **anular** el pedido si el cliente no concretó el pago.

### 3.2 Apoyo en Sorteos y Consultas

- Consultá rápidamente pedidos o fichas de clientes desde `/admin/pedidos` o `/pedido` en la web pública.
- Coordiná la entrega de premios y marcá los estados de seguimiento en `/admin/sorteos` según los permisos asignados.

---

## 4. Guía para Vendedores

### 4.1 Registrar una venta (`/admin/vender`)

1. Seleccioná la **campaña activa** y el **combo** que desea el cliente.
2. Elegí cómo se asignan las fichas (aleatorias o selección manual).
3. Ingresá los datos del cliente (nombre, teléfono, correo electrónico).
4. Elegí el método de pago:
   - **Efectivo**: la venta queda confirmada de inmediato, se descuentan las fichas y se suma el monto recaudado a tu saldo de efectivo por entregar (descontando tu comisión al liquidar).
   - **SINPE Móvil**: se muestra el QR/instrucciones de pago. Podés subir la captura del comprobante ahí mismo o dejar la orden en revisión para que un operador la apruebe. La pantalla te mostrará en vivo cuando el comprobante sea confirmado.
5. Al confirmar, podés compartir el comprobante/resumen directamente con el cliente por **WhatsApp**.

### 4.2 Mis Ventas (`/admin/mis-ventas`)

- Consultá todos tus pedidos registrados, filtrando por campaña, método de pago, estado o rango de fechas.
- Podés reenviar el enlace o detalle por WhatsApp al cliente o cancelar pedidos propios que aún sigan pendientes de pago.

### 4.3 Mi Caja y Liquidaciones (`/admin/mi-caja`)

En esta vista ves tu situación financiera en tiempo real:

- **Resumen superior**:
  - Cuánto **efectivo tenés por entregar** a la administración.
  - Cuánto tenés **a favor en comisiones** (por ejemplo, de ventas que tus clientes pagaron por SINPE directo a la empresa).
  - Tu **saldo neto** y tu **fondo de caja**.
- **Historial de movimientos**: filtrá por tipo de movimiento o fechas para revisar cada venta, comisión, cobro o pago recibido.
- **Liquidaciones cerradas por campaña**: al final de la página encontrarás tus cierres oficiales por campaña, mostrando las comisiones ganadas, el monto neto entregado o recibido y el estado de la liquidación (`Liquidada`, `Bloqueada / Incumplimiento` o `Revertida`).
