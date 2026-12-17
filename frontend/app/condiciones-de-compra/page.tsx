'use client';

import {
  LegalDocumentLayout,
  getCompanyDetails,
} from '@/components/public/legal-document-layout';

export default function CondicionesDeCompraPage() {
  return (
    <LegalDocumentLayout title="Condiciones de compra">
      {(support) => {
        const company = getCompanyDetails(support);
        return (
          <>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">Información del comercio</h2>
              <p>
                <strong>{company.brandName}</strong> es operada por{' '}
                <strong>{company.legalName}</strong>
                {company.legalId ? `, cédula jurídica ${company.legalId}` : ''}. Su actividad
                consiste en la venta en línea de pases digitales coleccionables con participación en
                sorteos promocionales.
              </p>
              <p>
                Domicilio: {company.address}.
                {company.email ? ` Correo corporativo: ${company.email}.` : ''} WhatsApp de atención
                y SINPE Móvil oficial de pago: <strong>{company.whatsapp}</strong>.
                {company.website ? ` Sitio web: ${company.website}.` : ''}
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">Pases digitales</h2>
              <p>
                Los pases digitales adquiridos corresponden a archivos coleccionables de uso personal
                emitidos de forma electrónica. Cada paquete indica la cantidad de pases y fichas
                incluidas, su precio y las condiciones relevantes antes de confirmar la compra.
              </p>
              <p>
                La compra habilita su descarga y uso personal; no incluye reventa, distribución
                pública ni explotación comercial, ni transfiere la titularidad de los derechos de
                autor. Los pases digitales no requieren entrega física.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Precio, pago y confirmación
              </h2>
              <p>
                Todos los precios se expresan en colones costarricenses (₡). Antes de confirmar se
                muestra el monto total a pagar y podés revisar o corregir tus datos de pedido.
              </p>
              <p>
                Para compras en línea, el SINPE Móvil oficial de pago es{' '}
                <strong>{company.sinpePhone}</strong> ({company.sinpeHolder}). Verificá el
                destinatario y el monto exacto antes de transferir, y adjuntá el comprobante mediante
                el enlace del pedido dentro del tiempo indicado. En compras realizadas con un
                vendedor autorizado en punto de venta, el pago en efectivo se confirma de inmediato.
              </p>
              <p>
                La reserva inicial no confirma el pago hasta que el comprobante sea verificado. Si no
                podemos confirmar el ingreso dentro del plazo, el pedido se cancela y las fichas
                vuelven a quedar disponibles. Si ya realizaste la transferencia y recibiste aviso
                de cancelación, contactanos antes de volver a pagar para revisar el caso.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">Errores de pago</h2>
              <p>
                Si enviás dinero a un destinatario distinto de los medios informados y{' '}
                {company.brandName} no recibe los fondos, ese pago no puede aplicarse al pedido ni
                ser devuelto por nosotros; deberás gestionarlo con tu entidad financiera. Esta regla
                no excluye nuestra responsabilidad ante instrucciones erróneas proporcionadas por{' '}
                {company.brandName}.
              </p>
              <p>
                Si recibimos un pago duplicado o un monto superior al del pedido, verificaremos el
                ingreso y devolveremos el excedente sin demora injustificada. Dicho excedente no
                genera automáticamente fichas adicionales.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Entrega, garantía y devoluciones
              </h2>
              <p>
                Podés consultar tus pases digitales y el estado de tu pedido en la sección{' '}
                <strong>Consultar pedido</strong> usando tu correo o teléfono. Si tenés algún
                inconveniente con la descarga o el comprobante, escribinos por WhatsApp al{' '}
                <strong>{company.whatsapp}</strong> indicando tu referencia de pedido.
              </p>
              <p>
                Reconocemos la garantía legal aplicable conforme a la normativa costarricense, con
                un mínimo de treinta (30) días hábiles desde la entrega, para corregir o reponer
                contenido dañado, incompleto o distinto al anunciado. Cuando resulte aplicable, podés
                ejercer el derecho de retracto dentro de los ocho (8) días hábiles siguientes a la
                compra; el reintegro procedente se realizará por el mismo medio de pago dentro del
                plazo legal máximo de ocho (8) días naturales.
              </p>
            </section>
          </>
        );
      }}
    </LegalDocumentLayout>
  );
}
