'use client';

export function normalizeWhatsAppPhone(phone?: string | null): string {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 8 ? `506${digits}` : digits;
}

/**
 * Construye el enlace universal `https://wa.me/...` compatible con app nativa y WhatsApp Web.
 */
export function buildWhatsAppUrl(
  phone?: string | null,
  text?: string,
  _preferDesktopWeb?: boolean,
): string {
  const normalizedPhone = normalizeWhatsAppPhone(phone);
  const params = new URLSearchParams();
  if (text) params.set('text', text);
  const qs = params.toString();
  const base = normalizedPhone ? `https://wa.me/${normalizedPhone}` : 'https://wa.me/';
  return qs ? `${base}?${qs}` : base;
}

export function usePreferDesktopWhatsApp(): boolean {
  return false;
}
