import { listPublicCampaigns } from '@/services/campaigns';
import {
  lookupPublicOrdersByCustomerRequest,
  type PublicOrderDetail,
} from '@/services/checkout';
import { getPublicSupportInfo, type PublicSupportInfo } from '@/services/support';
import type { PublicCampaign } from '@/types/campaign';

export type QuickOptionId =
  | 'how_it_works'
  | 'upload_proof_issue'
  | 'my_fichas'
  | 'order_status'
  | 'active_campaigns'
  | 'draw_and_progress'
  | 'how_to_pay'
  | 'my_payment_and_fichas'
  | 'how_to_buy'
  | 'talk_to_human';

export type LookupMode = 'my_fichas' | 'order_status' | 'my_payment_and_fichas' | null;

export interface BotAction {
  type: 'link' | 'copy' | 'whatsapp' | 'show_more_orders';
  label: string;
  href?: string;
  copyText?: string;
  identifier?: string;
  lookupMode?: LookupMode;
  offset?: number;
}

export interface BotMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  timestamp: string;
  actions?: BotAction[];
}

export interface BotResolution {
  messages: Omit<BotMessage, 'id' | 'timestamp'>[];
  nextLookupMode?: LookupMode;
  rememberedIdentifier?: string;
}

const ORDER_STATUS_LABELS: Record<string, string> = {
  PENDING_PAYMENT: 'Pendiente de pago',
  UNDER_REVIEW: 'En revisión SINPE',
  CONFIRMED: 'Aprobado',
  REJECTED: 'Rechazado',
  CANCELLED: 'Anulado',
  EXPIRED: 'Expirado',
};

function formatCurrencyCrc(amount: number): string {
  return `₡${amount.toLocaleString('es-CR')}`;
}

function formatDateCr(iso: string | null | undefined): string {
  if (!iso) return 'Por definir';
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return 'Por definir';
  return parsed.toLocaleDateString('es-CR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function extractCustomerIdentifier(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (emailRegex.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  const digitsOnly = trimmed.replace(/\D/g, '');
  const crPhone =
    digitsOnly.length === 11 && digitsOnly.startsWith('506')
      ? digitsOnly.slice(3)
      : digitsOnly;

  if (/^[245678]\d{7}$/.test(crPhone)) {
    return crPhone;
  }

  return null;
}

export function buildWhatsappUrl(phoneDigits: string, message: string): string {
  const digits = phoneDigits.replace(/\D/g, '');
  const full = digits.length === 8 ? `506${digits}` : digits;
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`;
}

export function openWhatsappLink(webUrl: string): void {
  if (typeof window === 'undefined') return;

  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  if (isMobile) {
    window.open(webUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  let desktopUrl: string | null = null;
  try {
    const parsed = new URL(webUrl);
    const phone = parsed.pathname.replace(/\D/g, '');
    const text = parsed.searchParams.get('text') ?? '';
    if (phone) {
      desktopUrl = `whatsapp://send?phone=${phone}&text=${encodeURIComponent(text)}`;
    }
  } catch {
    desktopUrl = null;
  }

  if (!desktopUrl) {
    window.open(webUrl, '_blank', 'noopener,noreferrer');
    return;
  }

  let handled = false;
  let fallbackTimer: number | undefined;

  const cleanup = () => {
    window.removeEventListener('blur', onAppOpened);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    if (fallbackTimer !== undefined) {
      window.clearTimeout(fallbackTimer);
    }
  };

  const onAppOpened = () => {
    handled = true;
    cleanup();
  };

  const onVisibilityChange = () => {
    if (document.hidden) {
      onAppOpened();
    }
  };

  window.addEventListener('blur', onAppOpened);
  document.addEventListener('visibilitychange', onVisibilityChange);

  fallbackTimer = window.setTimeout(() => {
    cleanup();
    if (!handled) {
      window.open(webUrl, '_blank', 'noopener,noreferrer');
    }
  }, 1200);

  window.location.href = desktopUrl;
}

const ORDERS_PAGE_SIZE = 4;
const ordersLookupCache = new Map<string, PublicOrderDetail[]>();

function formatOrdersResponse(
  orders: PublicOrderDetail[],
  mode: LookupMode,
  identifier: string,
  offset = 0,
): BotResolution {
  if (orders.length === 0) {
    return {
      nextLookupMode: null,
      rememberedIdentifier: identifier,
      messages: [
        {
          sender: 'bot',
          text:
            `No encontramos pedidos recientes asociados a "${identifier}".\n\n` +
            'Verificá si usaste otro correo o número de teléfono de 8 dígitos al comprar.',
          actions: [{ type: 'link', label: 'Ir a Consultar Pedido', href: '/pedido' }],
        },
      ],
    };
  }

  const page = orders.slice(offset, offset + ORDERS_PAGE_SIZE);
  const remaining = Math.max(0, orders.length - (offset + page.length));
  const lines: string[] = [];
  const actions: BotAction[] = [];

  for (const order of page) {
    const statusLabel = ORDER_STATUS_LABELS[order.status] ?? order.status;
    const fichasList =
      order.fichas.length > 0
        ? order.fichas.map((f) => `#${f.number}`).join(', ')
        : 'Se asignan al confirmar el pedido';

    if (mode === 'my_fichas') {
      lines.push(
        `• ${order.campaign.title} (${order.publicReference})\n` +
          `  Estado: ${statusLabel}\n` +
          `  Fichas: ${fichasList}`,
      );
    } else if (mode === 'my_payment_and_fichas') {
      const paymentStatus = order.payment
        ? `${ORDER_STATUS_LABELS[order.payment.status] ?? order.payment.status} (${formatCurrencyCrc(order.payment.amount)})`
        : 'Sin comprobante adjunto aún';
      lines.push(
        `• ${order.publicReference} — ${order.campaign.title}\n` +
          `  Pago: ${paymentStatus}\n` +
          `  Estado: ${statusLabel}\n` +
          `  Fichas: ${fichasList}`,
      );
    } else {
      lines.push(
        `• ${order.publicReference} — ${order.campaign.title}\n` +
          `  Estado: ${statusLabel} · Monto: ${formatCurrencyCrc(order.totalAmount)}`,
      );
    }

    actions.push({
      type: 'link',
      label: `Ver pase ${order.publicReference}`,
      href: `/pedido?q=${encodeURIComponent(identifier)}`,
    });
  }

  if (remaining > 0) {
    const nextBatch = Math.min(ORDERS_PAGE_SIZE, remaining);
    actions.push({
      type: 'show_more_orders',
      label: `Ver ${nextBatch} más (${remaining} restante${remaining === 1 ? '' : 's'})`,
      identifier,
      lookupMode: mode,
      offset: offset + page.length,
    });
    actions.push({
      type: 'link',
      label: `Ver todos (${orders.length}) en Consultar pedido`,
      href: `/pedido?q=${encodeURIComponent(identifier)}`,
    });
  }

  const rangeLabel =
    orders.length > ORDERS_PAGE_SIZE
      ? `Mostrando ${offset + 1}–${offset + page.length} de ${orders.length}`
      : `Encontré ${orders.length} pedido(s)`;

  const header =
    mode === 'my_fichas'
      ? `${rangeLabel} para ${identifier}:`
      : mode === 'my_payment_and_fichas'
        ? `Resumen de pago y fichas · ${rangeLabel} (${identifier}):`
        : `Estado de pedidos · ${rangeLabel} (${identifier}):`;

  return {
    nextLookupMode: null,
    rememberedIdentifier: identifier,
    messages: [
      {
        sender: 'bot',
        text: `${header}\n\n${lines.join('\n\n')}`,
        actions,
      },
    ],
  };
}

export async function resolveMoreOrders(
  identifier: string,
  mode: LookupMode,
  offset: number,
): Promise<BotResolution> {
  const cached = ordersLookupCache.get(identifier);
  if (cached) {
    return formatOrdersResponse(cached, mode, identifier, offset);
  }

  try {
    const orders = await lookupPublicOrdersByCustomerRequest(identifier);
    ordersLookupCache.set(identifier, orders);
    return formatOrdersResponse(orders, mode, identifier, offset);
  } catch {
    return {
      nextLookupMode: null,
      messages: [
        {
          sender: 'bot',
          text: 'No pudimos cargar los pedidos restantes en este momento. Podés verlos todos en Consultar pedido.',
          actions: [{ type: 'link', label: 'Ir a Consultar Pedido', href: '/pedido' }],
        },
      ],
    };
  }
}

async function resolveSupportSafe(): Promise<PublicSupportInfo | null> {
  try {
    return await getPublicSupportInfo();
  } catch {
    return null;
  }
}

async function resolveCampaignsSafe(): Promise<PublicCampaign[] | null> {
  try {
    return await listPublicCampaigns();
  } catch {
    return null;
  }
}

export async function resolveQuickOption(
  option: QuickOptionId,
  currentUrl?: string,
): Promise<BotResolution> {
  switch (option) {
    case 'how_it_works':
      return {
        nextLookupMode: null,
        messages: [
          {
            sender: 'bot',
            text:
              'Así funciona Premiático en 3 pasos:\n\n' +
              '1. Elegís una campaña activa y seleccionás tu combo de pases.\n' +
              '2. Reservás tus fichas y realizás el pago por SINPE Móvil.\n' +
              '3. Subís tu comprobante. Al aprobarse, recibís tu Pase digital con tus fichas oficiales.',
            actions: [{ type: 'link', label: 'Explorar campañas', href: '/#campanas' }],
          },
        ],
      };

    case 'upload_proof_issue': {
      const targetUrl = currentUrl || 'https://premiatico.com/pedido';
      return {
        nextLookupMode: null,
        messages: [
          {
            sender: 'bot',
            text:
              '¡No te preocupés! Si abriste el enlace desde WhatsApp, Instagram o Facebook, el navegador interno a veces bloquea la subida de imágenes.\n\n' +
              'Abrí Premiático directamente en Chrome o Safari, entrá a "Consultar pedido" con tu referencia y adjuntá el mismo comprobante.\n\n' +
              'No debés volver a pagar, únicamente subir el mismo comprobante.',
            actions: [
              { type: 'copy', label: 'Copiar enlace', copyText: targetUrl },
              { type: 'link', label: 'Ir a Consultar Pedido', href: '/pedido' },
            ],
          },
        ],
      };
    }

    case 'my_fichas':
      return {
        nextLookupMode: 'my_fichas',
        messages: [
          {
            sender: 'bot',
            text: 'Para consultar tus fichas asignadas, escribí abajo tu correo electrónico o número de teléfono (8 dígitos) y pulsá enviar.',
          },
        ],
      };

    case 'order_status':
      return {
        nextLookupMode: 'order_status',
        messages: [
          {
            sender: 'bot',
            text: 'Para revisar el estado de tu pedido, escribí abajo tu correo electrónico o teléfono de 8 dígitos y pulsá enviar.',
          },
        ],
      };

    case 'my_payment_and_fichas':
      return {
        nextLookupMode: 'my_payment_and_fichas',
        messages: [
          {
            sender: 'bot',
            text: 'Escribí abajo el correo o teléfono (8 dígitos) con el que hiciste la compra para ver tu pago y tus fichas.',
          },
        ],
      };

    case 'active_campaigns': {
      const campaigns = await resolveCampaignsSafe();
      if (!campaigns || campaigns.length === 0) {
        return {
          nextLookupMode: null,
          messages: [
            {
              sender: 'bot',
              text: 'En este momento no hay campañas activas publicadas. Muy pronto anunciaremos nuevas promociones.',
              actions: [{ type: 'link', label: 'Ver ganadores', href: '/ganadores' }],
            },
          ],
        };
      }

      const list = campaigns.slice(0, 4).map((c) => {
        const minCombo = c.combos
          .filter((combo) => combo.isActive)
          .sort((a, b) => a.price - b.price)[0];
        const priceLabel = minCombo
          ? `Combos desde ${formatCurrencyCrc(minCombo.price)}`
          : `${c.totalFichas.toLocaleString('es-CR')} fichas`;
        return `• ${c.title}\n  ${priceLabel} · Avance: ${Math.round(c.progress.soldPercentage)}%`;
      });

      const actions: BotAction[] = campaigns.slice(0, 2).map((c) => ({
        type: 'link',
        label: `Ver ${c.title}`,
        href: `/campana?slug=${encodeURIComponent(c.slug)}`,
      }));

      return {
        nextLookupMode: null,
        messages: [
          {
            sender: 'bot',
            text: `Campañas activas en este momento:\n\n${list.join('\n\n')}`,
            actions,
          },
        ],
      };
    }

    case 'draw_and_progress': {
      const campaigns = await resolveCampaignsSafe();
      if (!campaigns || campaigns.length === 0) {
        return {
          nextLookupMode: null,
          messages: [
            {
              sender: 'bot',
              text: 'No hay campañas activas en este momento para mostrar fecha de sorteo o avance.',
            },
          ],
        };
      }

      const lines = campaigns.slice(0, 4).map((c) => {
        const drawLabel = c.drawAt
          ? formatDateCr(c.drawAt)
          : `Al completar emisión (cierre ref. ${formatDateCr(c.endAt)})`;
        return (
          `• ${c.title}\n` +
          `  Avance: ${Math.round(c.progress.soldPercentage)}% (${c.progress.confirmedFichas.toLocaleString('es-CR')} / ${c.totalFichas.toLocaleString('es-CR')} fichas)\n` +
          `  Sorteo: ${drawLabel}`
        );
      });

      return {
        nextLookupMode: null,
        messages: [
          {
            sender: 'bot',
            text: `Fecha y avance de campañas:\n\n${lines.join('\n\n')}`,
          },
        ],
      };
    }

    case 'how_to_pay': {
      const support = await resolveSupportSafe();
      if (!support) {
        return {
          nextLookupMode: null,
          messages: [
            {
              sender: 'bot',
              text:
                'El pago se realiza por SINPE Móvil al número que aparece al confirmar tu reserva.\n\n' +
                'En el detalle de la transferencia colocá tu referencia de pedido y luego subí la captura del comprobante.',
            },
          ],
        };
      }

      const bankLine = support.sinpeBankName ? `\nBanco: ${support.sinpeBankName}` : '';
      const noticeLine = support.sinpeDetailNotice ? `\n\nDetalle: ${support.sinpeDetailNotice}` : '';

      return {
        nextLookupMode: null,
        messages: [
          {
            sender: 'bot',
            text:
              `Datos para pagar por SINPE Móvil:\n\n` +
              `Teléfono SINPE: ${support.sinpePhone}\n` +
              `Titular: ${support.sinpeHolderName}${bankLine}\n\n` +
              `${support.sinpeInstructions}${noticeLine}`,
            actions: [
              { type: 'copy', label: `Copiar SINPE ${support.sinpePhone}`, copyText: support.sinpePhone },
            ],
          },
        ],
      };
    }

    case 'how_to_buy':
      return {
        nextLookupMode: null,
        messages: [
          {
            sender: 'bot',
            text:
              'Comprar es súper rápido:\n\n' +
              '1. Entrá a la campaña que te interesa y elegí tu combo de pases.\n' +
              '2. Completá tu nombre, teléfono y correo.\n' +
              '3. Hacé el SINPE Móvil por el monto exacto y subí el comprobante.\n\n' +
              '¡Listo! Apenas se valide tu pago podrás ver y descargar tus pases y fichas.',
            actions: [{ type: 'link', label: 'Ver campañas', href: '/#campanas' }],
          },
        ],
      };

    case 'talk_to_human': {
      const support = await resolveSupportSafe();
      const phone = support?.supportWhatsapp ?? '88887777';
      const url = buildWhatsappUrl(
        phone,
        'Hola equipo de Premiático, necesito ayuda con una consulta.',
      );

      return {
        nextLookupMode: null,
        messages: [
          {
            sender: 'bot',
            text: `Con gusto te atendemos por WhatsApp al ${phone} para ayudarte personalmente.`,
            actions: [
              { type: 'whatsapp', label: 'Abrir WhatsApp', href: url },
              { type: 'copy', label: `Copiar ${phone}`, copyText: phone },
            ],
          },
        ],
      };
    }
  }
}

export async function resolveUserInput(
  rawText: string,
  lookupMode: LookupMode,
  currentUrl?: string,
): Promise<BotResolution> {
  const identifier = extractCustomerIdentifier(rawText);
  if (identifier) {
    try {
      const orders = await lookupPublicOrdersByCustomerRequest(identifier);
      ordersLookupCache.set(identifier, orders);
      return formatOrdersResponse(orders, lookupMode ?? 'order_status', identifier, 0);
    } catch {
      return {
        nextLookupMode: null,
        messages: [
          {
            sender: 'bot',
            text: 'No pudimos consultar tus pedidos en este momento. Intentá de nuevo o usá la pantalla Consultar pedido.',
            actions: [{ type: 'link', label: 'Ir a Consultar Pedido', href: '/pedido' }],
          },
        ],
      };
    }
  }

  const normalized = normalizeText(rawText);

  if (normalized.includes('comprobante') || normalized.includes('subir') || normalized.includes('foto') || normalized.includes('error')) {
    return resolveQuickOption('upload_proof_issue', currentUrl);
  }
  if (normalized.includes('ficha') || normalized.includes('numero') || normalized.includes('chance') || normalized.includes('pase')) {
    return resolveQuickOption('my_fichas', currentUrl);
  }
  if (normalized.includes('estado') || normalized.includes('pedido') || normalized.includes('orden')) {
    return resolveQuickOption('order_status', currentUrl);
  }
  if (normalized.includes('sinpe') || normalized.includes('pagar') || normalized.includes('pago') || normalized.includes('cuenta')) {
    return resolveQuickOption('how_to_pay', currentUrl);
  }
  if (normalized.includes('comprar') || normalized.includes('combo') || normalized.includes('adquirir')) {
    return resolveQuickOption('how_to_buy', currentUrl);
  }
  if (normalized.includes('campana') || normalized.includes('activa') || normalized.includes('premio') || normalized.includes('sorteo') && normalized.includes('que')) {
    return resolveQuickOption('active_campaigns', currentUrl);
  }
  if (normalized.includes('fecha') || normalized.includes('cuando') || normalized.includes('avance') || normalized.includes('juega')) {
    return resolveQuickOption('draw_and_progress', currentUrl);
  }
  if (normalized.includes('funciona') || normalized.includes('ayuda') || normalized.includes('hola')) {
    return resolveQuickOption('how_it_works', currentUrl);
  }
  if (normalized.includes('humano') || normalized.includes('persona') || normalized.includes('whatsapp') || normalized.includes('agente') || normalized.includes('soporte')) {
    return resolveQuickOption('talk_to_human', currentUrl);
  }

  return {
    nextLookupMode: lookupMode,
    messages: [
      {
        sender: 'bot',
        text:
          'No logré identificar tu consulta. Podés escribir tu correo o teléfono de 8 dígitos para ver tus pedidos, o abrir el menú "Opciones" abajo.',
      },
    ],
  };
}
