import { z } from 'zod';

/**
 * Elimina caracteres de control invisibles, colapsa espacios repetidos y recorta extremos.
 */
export function sanitizeText(value: string): string {
  return value
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Elimina caracteres de control (conservando saltos de línea) y recorta extremos.
 */
export function sanitizeMultilineText(value: string): string {
  return value
    .replace(/[\u0000-\u0009\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim();
}

/**
 * Normaliza un número de teléfono a dígitos puros.
 * Si tiene prefijo de Costa Rica (+506 / 506) con 11 dígitos, lo reduce a 8 dígitos.
 */
export function normalizePhoneCR(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 11 && digits.startsWith('506')) {
    return digits.slice(3);
  }
  return digits;
}

export const sanitizedString = (minLen: number, maxLen: number, minMessage?: string) =>
  z
    .string()
    .transform(sanitizeText)
    .pipe(
      z
        .string()
        .min(minLen, minMessage)
        .max(maxLen),
    );

export const crPhoneSchema = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{8,20}$/, 'Teléfono inválido (formato Costa Rica: 8 dígitos)')
  .transform(normalizePhoneCR)
  .refine((digits) => digits.length >= 8 && digits.length <= 15, {
    message: 'Teléfono inválido (debe tener entre 8 y 15 dígitos)',
  });

export const sinpePhoneSchema = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{8,18}$/, 'Ingresá un número SINPE válido de Costa Rica (8 dígitos)')
  .transform(normalizePhoneCR)
  .refine((digits) => digits.length === 8, {
    message: 'El número SINPE debe tener exactamente 8 dígitos',
  });

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(160)
  .email('Correo electrónico inválido');

export const optionalEmailSchema = z
  .union([
    z.string().trim().toLowerCase().max(160).email('Correo electrónico inválido'),
    z.literal(''),
  ])
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null));

export const optionalSafeUrlSchema = z
  .string()
  .trim()
  .max(300)
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null))
  .refine(
    (val) => {
      if (!val) return true;
      try {
        const parsed = new URL(val);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
      } catch {
        return false;
      }
    },
    { message: 'Ingresá una URL válida que inicie con http:// o https://' },
  );
