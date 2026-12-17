'use client';

import {
  LegalDocumentLayout,
  getCompanyDetails,
} from '@/components/public/legal-document-layout';

export default function ReglasDePromocionesPage() {
  return (
    <LegalDocumentLayout title="Reglas generales de promociones">
      {(support) => {
        const company = getCompanyDetails(support);
        return (
          <>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">Organizador y ámbito</h2>
              <p>
                Las promociones publicadas en <strong>{company.brandName}</strong> son organizadas
                por <strong>{company.legalName}</strong>
                {company.legalId ? `, cédula jurídica ${company.legalId}` : ''}, con domicilio en{' '}
                {company.address}.
                {company.email ? ` Correo corporativo: ${company.email}.` : ''} Atención y
                coordinación por WhatsApp al <strong>{company.whatsapp}</strong>.
              </p>
              <p>
                Las promociones se dirigen a personas mayores de 18 años en Costa Rica. La entrega y
                formalización de los premios se realizan únicamente dentro del territorio de Costa
                Rica, previa acreditación de identidad y cumplimiento de estas reglas.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Información de cada campaña
              </h2>
              <p>
                Los premios, sus características, las fechas de inicio y cierre, el sorteo de
                referencia y la fecha y hora programadas se detallan en la página de cada campaña
                antes de realizar la compra. Todas las horas corresponden a Costa Rica.
              </p>
              <p>
                Al finalizar una campaña, la portada puede actualizarse para mostrar nuevas
                promociones activas, sin que ello modifique los derechos o condiciones aplicables a
                pedidos ya confirmados.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Pases digitales y fichas incluidas
              </h2>
              <p>
                Al adquirir un combo o paquete elegible de pases digitales, se asignan las fichas
                numeradas indicadas en la oferta y en el resumen del pedido antes de confirmar la
                compra. Las fichas no tienen cobro adicional y permiten participar por los premios
                anunciados según las condiciones de cada campaña o premio especial.
              </p>
              <p>
                Cuando una campaña habilite bonificaciones o números inversos, sus cantidades,
                condiciones y vigencia se mostrarán antes de confirmar el pedido.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Reserva, confirmación y cierre
              </h2>
              <p>
                Al generar un pedido con pago por SINPE Móvil, las fichas quedan reservadas
                temporalmente durante la ventana indicada. Si el comprobante no se recibe o no se
                puede confirmar, el pedido se cancela y las fichas vuelven a liberarse.
              </p>
              <p>
                Los pedidos y comprobantes deben recibirse antes del cierre anunciado de cada
                campaña o sorteo flash. Únicamente participan en el sorteo las fichas
                correspondientes a pedidos debidamente confirmados. Una compra anulada antes del
                sorteo deja sin efecto sus fichas.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Selección, resultado, contacto y aceptación
              </h2>
              <p>
                La selección del número ganador se realiza conforme al sorteo de referencia o
                evaluación verificada indicada en la campaña, y el resultado oficial se publica en la
                sección <strong>Ganadores</strong> junto con el número favorecido.
              </p>
              <p>
                Contactaremos a la persona favorecida mediante los datos registrados en su pedido. La
                persona ganadora contará con un plazo de <strong>tres (3) días naturales (72 horas)</strong>{' '}
                desde el primer aviso escrito para responder y aceptar el premio por WhatsApp al{' '}
                <strong>{company.whatsapp}</strong> y coordinar su entrega. Este plazo es para
                aceptar y coordinar, sin exigir el retiro físico o traspaso dentro de esas 72 horas.
              </p>
              <p>
                Si el número favorecido no corresponde a un pedido válido y confirmado, o si la
                persona favorecida no acepta dentro del plazo tras haberse acreditado la
                notificación, se podrá realizar una nueva selección conforme a las condiciones de la
                campaña.
              </p>
            </section>
          </>
        );
      }}
    </LegalDocumentLayout>
  );
}
