import { z } from 'zod';
import {
  crPhoneSchema,
  emailSchema,
  normalizePhoneCR,
  sanitizedString,
  sanitizeText,
} from '../../core/input-sanitizers.js';

export const createOrderSchema = z
  .object({
    sessionId: z.string().min(1),
    sessionToken: z.string().min(16),
    firstName: sanitizedString(2, 60, 'Ingresá tu nombre').optional(),
    lastName: sanitizedString(2, 80, 'Ingresá tus apellidos').optional(),
    fullName: sanitizedString(3, 120).optional(),
    email: emailSchema,
    phone: crPhoneSchema,
  })
  .refine((data) => Boolean(data.fullName || (data.firstName && data.lastName)), {
    message: 'Ingresá tu nombre y apellidos',
    path: ['firstName'],
  });

export const cancelOrderSchema = z.object({
  accessToken: z.string().min(16),
});

export const orderLookupParamsSchema = z.object({
  publicReference: z.string().trim().min(5).max(30),
});

export const orderLookupQuerySchema = z.object({
  token: z.string().min(16),
});

export const customerOrderLookupSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(5, 'Ingresá tu correo electrónico o número de teléfono')
    .max(120)
    .transform((val) => {
      if (val.includes('@')) return val.toLowerCase();
      if (/^[0-9+\-\s()]+$/.test(val)) return normalizePhoneCR(val);
      return sanitizeText(val);
    }),
});
