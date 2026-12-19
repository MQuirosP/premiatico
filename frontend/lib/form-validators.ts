/**
 * Elimina caracteres de control, colapsa espacios múltiples y recorta extremos.
 */
export function sanitizeInputText(value: string): string {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extrae dígitos del teléfono y normaliza el prefijo +506 de Costa Rica (11 -> 8 dígitos).
 */
export function normalizePhoneInput(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('506')) {
    return digits.slice(3);
  }
  return digits;
}

/**
 * Verifica que el teléfono contenga únicamente caracteres permitidos y entre 8 y 15 dígitos.
 */
export function isValidPhoneCR(value: string): boolean {
  const trimmed = value.trim();
  if (!/^[0-9+\-\s()]{8,20}$/.test(trimmed)) return false;
  const digits = normalizePhoneInput(trimmed);
  return digits.length >= 8 && digits.length <= 15;
}

/**
 * Verifica un correo electrónico normalizado.
 */
export function isValidEmail(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) && normalized.length <= 160;
}

/**
 * Normaliza el identificador de búsqueda de pedidos (teléfono o correo).
 */
export function normalizeLookupIdentifier(value: string): string {
  const trimmed = value.trim();
  if (trimmed.includes('@')) {
    return trimmed.toLowerCase();
  }
  if (/^[0-9+\-\s()]+$/.test(trimmed)) {
    return normalizePhoneInput(trimmed);
  }
  return sanitizeInputText(trimmed);
}

export type CustomerFieldName = 'fullName' | 'phone' | 'email';

export function validateCustomerField(
  field: CustomerFieldName,
  value: string,
  options?: { emailRequired?: boolean },
): string | undefined {
  if (field === 'fullName') {
    return sanitizeInputText(value).length < 2
      ? 'Ingresá el nombre completo (mínimo 2 caracteres).'
      : undefined;
  }
  if (field === 'phone') {
    return !isValidPhoneCR(value) ? 'Ingresá un teléfono válido (8 dígitos).' : undefined;
  }
  const cleanEmail = value.trim().toLowerCase();
  if (!cleanEmail) {
    return options?.emailRequired ? 'Ingresá un correo electrónico.' : undefined;
  }
  return !isValidEmail(cleanEmail) ? 'Ingresá un correo electrónico válido.' : undefined;
}
