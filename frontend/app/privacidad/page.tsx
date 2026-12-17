'use client';

import {
  LegalDocumentLayout,
  getCompanyDetails,
} from '@/components/public/legal-document-layout';

export default function PrivacidadPage() {
  return (
    <LegalDocumentLayout title="Política de privacidad">
      {(support) => {
        const company = getCompanyDetails(support);
        return (
          <>
            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">Responsable y uso de los datos</h2>
              <p>
                <strong>{company.legalName}</strong>
                {company.legalId ? `, cédula jurídica ${company.legalId}` : ''}, con domicilio en{' '}
                {company.address}, es responsable del tratamiento de los datos personales recabados
                en <strong>{company.brandName}</strong>.
                {company.email ? ` Correo corporativo: ${company.email}.` : ''} Canal de atención:
                WhatsApp <strong>{company.whatsapp}</strong>.
              </p>
              <p>
                Tratamos los datos que proporcionás al comprar o contactarnos —nombre, teléfono,
                correo electrónico, detalle del pedido, comprobante y estado de pago, fichas
                asignadas y comunicaciones de atención— con el fin de procesar tu compra, emitir
                tus pases digitales, administrar la participación en los sorteos y atender consultas.
                Si resultás favorecido, solicitaremos la documentación necesaria para verificar tu
                identidad y formalizar la entrega del premio.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Acceso, conservación y seguridad
              </h2>
              <p>
                Solo podrán acceder a los datos el personal autorizado y los proveedores tecnológicos
                que intervienen en la operación de la plataforma, gestión de pagos, envío de
                notificaciones y atención al cliente, estrictamente en lo necesario para cumplir
                esas funciones. También se facilitará información a las autoridades competentes
                cuando exista una obligación legal.
              </p>
              <p>
                Conservamos los registros durante el tiempo necesario para atender tu pedido,
                gestionar la promoción asociada, cumplir obligaciones contables o legales y resolver
                eventuales reclamos, aplicando medidas técnicas y administrativas de seguridad.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Comunicaciones y promociones
              </h2>
              <p>
                Utilizaremos tu teléfono o correo electrónico para enviarte avisos necesarios sobre
                el estado de tu pedido, confirmación de pago y resultados de sorteos en los que
                participés. Si autorizás envíos promocionales adicionales, podrás darte de baja en
                cualquier momento solicitándolo por WhatsApp o mediante el enlace correspondiente;
                dicha baja no impide que sigás recibiendo notificaciones sobre pedidos activos.
              </p>
            </section>

            <section className="space-y-2">
              <h2 className="text-base font-bold text-slate-900">
                Derechos e imagen (Ley N.° 8968)
              </h2>
              <p>
                De conformidad con la Ley de Protección de la Persona frente al tratamiento de sus
                datos personales (Ley N.° 8968), podés solicitar acceso, rectificación,
                actualización o supresión de tus datos, o revocar consentimientos otorgados, a
                través de nuestro canal de atención por WhatsApp al{' '}
                <strong>{company.whatsapp}</strong>
                {company.email ? ` o al correo ${company.email}` : ''}. Resolveremos tu solicitud
                dentro del plazo legal de cinco (5) días hábiles, previa verificación proporcional de
                identidad.
              </p>
              <p>
                Al publicar ganadores en la plataforma mostraremos únicamente la información
                necesaria (premio, campaña y número ganador), evitando divulgar documentos de
                identidad completos, teléfonos u otros datos personales innecesarios. Cualquier uso
                de imagen o voz con fines publicitarios requerirá una autorización específica y
                opcional; rechazarla no afecta el derecho a recibir el premio.
              </p>
            </section>
          </>
        );
      }}
    </LegalDocumentLayout>
  );
}
