import { z } from 'zod';
import {
  crPhoneSchema,
  optionalEmailSchema,
  sanitizedString,
  sanitizeText,
} from '../../core/input-sanitizers.js';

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
    fullName: sanitizedString(2, 120, 'Ingresá el nombre del cliente'),
    phone: crPhoneSchema,
    email: optionalEmailSchema,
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
  campaignId: z.string().trim().min(1).optional(),
  notes: z.string().max(300).transform(sanitizeText).optional(),
});

export const settlementCampaignQuerySchema = z.object({
  campaignId: z.string().trim().min(1, 'Seleccioná una campaña'),
});

export const settleSellerCampaignSchema = z.object({
  campaignId: z.string().trim().min(1),
  sellerId: z.string().trim().min(1),
  mode: z.enum(['SETTLE', 'DEFAULT_BLOCK']).default('SETTLE'),
  includeFundReturn: z.boolean().default(false),
  notes: z.string().max(300).transform(sanitizeText).optional(),
});

export const settlementIdParamSchema = z.object({
  settlementId: z.string().trim().min(1),
});

export const reverseSettlementSchema = z.object({
  reason: z.string().max(250).transform(sanitizeText).optional(),
});

export const reverseSellerMovementParamsSchema = z.object({
  id: z.string().trim().min(1),
  movementId: z.string().trim().min(1),
});

export const reverseSellerMovementSchema = z.object({
  reason: z.string().max(250).transform(sanitizeText).optional(),
});

export const sellerReportQuerySchema = z.object({
  campaignId: z.string().trim().optional(),
  sellerId: z.string().trim().optional(),
  from: z.string().trim().optional(),
  to: z.string().trim().optional(),
});

export type CreateSellerOrderInput = z.infer<typeof createSellerOrderSchema>;
export type CreateSellerMovementInput = z.infer<typeof createSellerMovementSchema>;
export type SettleSellerCampaignInput = z.infer<typeof settleSellerCampaignSchema>;
export type SellerReportQuery = z.infer<typeof sellerReportQuerySchema>;
