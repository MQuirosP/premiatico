import { CampaignExpenseCategory } from '@prisma/client';
import { z } from 'zod';

export const campaignFinanceParamSchema = z.object({
  campaignId: z.string().trim().min(1),
});

export const expenseIdParamSchema = z.object({
  expenseId: z.string().trim().min(1),
});

export const createCampaignExpenseSchema = z.object({
  category: z.nativeEnum(CampaignExpenseCategory).default(CampaignExpenseCategory.OPERATIONAL),
  description: z.string().trim().min(2, 'Ingresá una descripción').max(200),
  amount: z.coerce.number().int().positive('El monto debe ser mayor a cero').max(1_000_000_000),
});

export type CreateCampaignExpenseInput = z.infer<typeof createCampaignExpenseSchema>;
