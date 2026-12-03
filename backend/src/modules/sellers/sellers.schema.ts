import { z } from 'zod';

export const createSellerOrderSchema = z.object({
  campaignId: z.string().trim().min(1, 'Seleccioná una campaña'),
  comboId: z.string().trim().min(1, 'Seleccioná un combo'),
  quantity: z.coerce.number().int().min(1).max(10).default(1),
  selectionMode: z.enum(['RANDOM', 'MANUAL']).default('RANDOM'),
  selectedNumbers: z.array(z.string().trim().min(1).max(5)).optional(),
  includeInverse: z.boolean().default(false),
  paymentMethod: z.enum(['CASH', 'SINPE_MOVIL']),
  idempotencyKey: z.string().trim().min(8).max(120).optional(),
  customer: z.object({
    fullName: z.string().trim().min(2, 'Ingresá el nombre del cliente').max(120),
    phone: z.string().trim().min(6, 'Ingresá un teléfono válido').max(30),
    email: z
      .union([z.string().trim().email('Correo inválido').max(160), z.literal('')])
      .optional()
      .nullable()
      .transform((v) => (v && v.length > 0 ? v.toLowerCase() : null)),
  }),
});

export const upsertCampaignCommissionSchema = z.object({
  sellerId: z.string().trim().min(1),
  campaignId: z.string().trim().min(1),
  commissionBps: z.coerce.number().int().min(0).max(10000),
});

export const deleteCampaignCommissionParamsSchema = z.object({
  sellerId: z.string().trim().min(1),
  campaignId: z.string().trim().min(1),
});

export const sellerIdParamSchema = z.object({
  id: z.string().trim().min(1),
});

export const publicReferenceParamSchema = z.object({
  publicReference: z.string().trim().min(3).max(40),
});

export const createSellerMovementSchema = z.object({
  type: z.enum(['OPENING_FUND', 'FUND_RETURN', 'COLLECTION', 'PAYOUT', 'ADJUSTMENT']),
  amount: z.coerce
    .number()
    .int()
    .refine((v) => v !== 0, 'El monto no puede ser cero'),
  notes: z.string().trim().max(300).optional(),
});

export const reverseSellerMovementParamsSchema = z.object({
  id: z.string().trim().min(1),
  movementId: z.string().trim().min(1),
});

export const reverseSellerMovementSchema = z.object({
  reason: z.string().trim().max(250).optional(),
});

export const sellerReportQuerySchema = z.object({
  campaignId: z.string().trim().optional(),
  sellerId: z.string().trim().optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

export type CreateSellerOrderInput = z.infer<typeof createSellerOrderSchema>;
export type CreateSellerMovementInput = z.infer<typeof createSellerMovementSchema>;
export type SellerReportQuery = z.infer<typeof sellerReportQuerySchema>;
