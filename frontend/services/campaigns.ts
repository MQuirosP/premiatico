import { apiRequest } from '@/lib/api';
import type {
  AdminCampaign,
  CampaignDrawMode,
  CampaignPrize,
  DigitalPass,
  LegalApprovalStatus,
  OrderChannel,
  PrizeAmountScope,
  PrizeCategory,
  PrizeDrawWeightMode,
  PublicCampaign,
} from '@/types/campaign';
import type { WinnerDeliveryStatus, WinnerSourceType } from '@/lib/domain-constants';

export async function listPublicCampaigns(): Promise<PublicCampaign[]> {
  const res = await apiRequest<{ campaigns: PublicCampaign[] }>('/campaigns');
  return res.campaigns;
}

export async function getPublicCampaignBySlug(slug: string): Promise<PublicCampaign> {
  const res = await apiRequest<{ campaign: PublicCampaign }>(`/campaigns/${encodeURIComponent(slug)}`);
  return res.campaign;
}

export interface NumberAvailabilityResult {
  input: string;
  normalized: string | null;
  valid: boolean;
  available: boolean;
  reason: string | null;
  suggestions: string[];
}

export async function checkCampaignNumbersRequest(
  campaignId: string,
  numbers: string[],
): Promise<{
  digits: number;
  maxPool: number;
  allAvailable: boolean;
  results: NumberAvailabilityResult[];
}> {
  return apiRequest(`/campaigns/${encodeURIComponent(campaignId)}/numbers/check`, {
    method: 'POST',
    body: JSON.stringify({ numbers }),
  });
}

export async function searchCampaignNumbersBySuffixRequest(
  campaignId: string,
  suffix: string,
  limit = 12,
): Promise<{ digits: number; suffix: string; available: string[] }> {
  const qs = new URLSearchParams({ suffix, limit: String(limit) });
  return apiRequest(`/campaigns/${encodeURIComponent(campaignId)}/numbers/search?${qs.toString()}`);
}

export interface PublicWinnerItem {
  id: string;
  sourceType: 'CAMPAIGN' | 'FLASH' | 'PRIZE';
  campaignTitle: string;
  campaignSlug: string;
  prizeName: string;
  prizeDescription: string | null;
  estimatedValue: number | null;
  drawAt?: string | null;
  drawReference: string | null;
  winningNumber: string;
  evaluatedAt: string;
}

export async function listPublicWinners(): Promise<PublicWinnerItem[]> {
  const res = await apiRequest<{ winners: PublicWinnerItem[] }>('/campaigns/winners');
  return res.winners;
}

export async function listAdminCampaigns(): Promise<AdminCampaign[]> {
  const res = await apiRequest<{ campaigns: AdminCampaign[] }>('/admin/campaigns');
  return res.campaigns;
}

export interface CampaignWinnerResult {
  winningNumber: string;
  digits: number;
  evaluatedAt: string;
  notes: string | null;
  winner: {
    orderId: string;
    publicReference: string;
    totalAmount: number;
    confirmedAt: string | null;
    comboNames: string[];
    customer: {
      fullName: string;
      email: string;
      phone: string;
    };
  } | null;
}

export interface AdminCampaignPrize extends CampaignPrize {
  winningOrderId?: string | null;
  winningOrder?: {
    id: string;
    publicReference: string;
    totalAmount: number;
    confirmedAt: string | null;
    customer: {
      fullName: string;
      email: string;
      phone: string;
    };
    items: Array<{ comboNameSnapshot: string }>;
  } | null;
}

export interface PrizeWinnerEvaluationResult {
  prizeId: string;
  prizeName: string;
  drawReference: string | null;
  winningNumber: string;
  digits: number;
  evaluatedAt: string;
  notes: string | null;
  winner: CampaignWinnerResult['winner'];
}

export interface AdminCampaignDetail extends AdminCampaign {
  numberDigits?: number;
  winnerResult?: CampaignWinnerResult | null;
  prizes: AdminCampaignPrize[];
  combos: Array<
    AdminCampaign['combos'][number] & {
      passItems?: Array<{
        id: string;
        quantity: number;
        digitalPass: DigitalPass;
      }>;
    }
  >;
  orders: Array<{
    id: string;
    publicReference: string;
    channel?: 'WEB' | 'PARTNER';
    partnerCode?: string | null;
    status: string;
    totalAmount: number;
    createdAt: string;
    customer: { id: string; fullName: string; email: string | null; phone: string };
    items: Array<{
      comboNameSnapshot: string;
      passQuantitySnapshot: number;
      fichaQuantitySnapshot: number;
    }>;
    participations: Array<{ number: string; status: string }>;
  }>;
}

export async function getAdminCampaignDetail(id: string): Promise<AdminCampaignDetail> {
  const res = await apiRequest<{ campaign: AdminCampaignDetail }>(
    `/admin/campaigns/${encodeURIComponent(id)}`,
  );
  return res.campaign;
}

export async function cancelAdminOrder(
  orderId: string,
  reason?: string,
): Promise<{ orderId: string; publicReference: string; status: 'CANCELLED' }> {
  return apiRequest<{ orderId: string; publicReference: string; status: 'CANCELLED' }>(
    `/admin/orders/${encodeURIComponent(orderId)}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify(reason ? { reason } : {}),
    },
  );
}

export async function createAdminCampaign(payload: {
  slug: string;
  title: string;
  description: string;
  category?: string;
  categoryId?: string | null;
  startAt: string;
  endAt: string;
  drawAt?: string | null;
  drawReference?: string | null;
  totalFichas: number;
  maxNumberChanges: number;
  requiresLegalApproval: boolean;
  legalApprovalStatus: 'NOT_REQUIRED' | 'PENDING' | 'APPROVED' | 'REJECTED';
  legalApprovalReference?: string;
  terms: string;
  coverImageKey?: string | null;
  galleryImages?: Array<{ imageKey: string; isCover: boolean }>;
  enableInverseNumbers?: boolean;
  allowManualSelection?: boolean;
  themeColor?: string;
  drawMode?: CampaignDrawMode;
  subtitle?: string | null;
  countdownTitle?: string | null;
}): Promise<AdminCampaign> {
  const res = await apiRequest<{ campaign: AdminCampaign }>('/admin/campaigns', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.campaign;
}

export async function updateAdminCampaign(
  id: string,
  payload: {
    title?: string;
    description?: string;
    category?: string;
    categoryId?: string | null;
    endAt?: string;
    terms?: string;
    legalApprovalStatus?: LegalApprovalStatus;
    legalApprovalReference?: string | null;
    requiresLegalApproval?: boolean;
    drawAt?: string | null;
    drawReference?: string | null;
    coverImageKey?: string | null;
    galleryImages?: Array<{ imageKey: string; isCover: boolean }>;
    enableInverseNumbers?: boolean;
    allowManualSelection?: boolean;
    maxNumberChanges?: number;
    themeColor?: string;
    subtitle?: string | null;
    countdownTitle?: string | null;
    drawMode?: CampaignDrawMode;
  },
): Promise<AdminCampaign> {
  const res = await apiRequest<{ campaign: AdminCampaign }>(`/admin/campaigns/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
  return res.campaign;
}

export async function publishAdminCampaign(id: string): Promise<AdminCampaign> {
  const res = await apiRequest<{ campaign: AdminCampaign }>(`/admin/campaigns/${id}/publish`, {
    method: 'POST',
  });
  return res.campaign;
}

export async function pauseAdminCampaign(id: string): Promise<AdminCampaign> {
  const res = await apiRequest<{ campaign: AdminCampaign }>(`/admin/campaigns/${id}/pause`, {
    method: 'POST',
  });
  return res.campaign;
}

export async function closeAdminCampaign(id: string): Promise<AdminCampaign> {
  const res = await apiRequest<{ campaign: AdminCampaign }>(`/admin/campaigns/${id}/close`, {
    method: 'POST',
  });
  return res.campaign;
}

export async function listAdminPasses(): Promise<DigitalPass[]> {
  const res = await apiRequest<{ passes: DigitalPass[] }>('/admin/passes');
  return res.passes;
}

export async function createAdminPass(payload: {
  name: string;
  description: string;
  fileKey: string;
  mimeType: string;
  fileSize: number;
}): Promise<DigitalPass> {
  const res = await apiRequest<{ pass: DigitalPass }>('/admin/passes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.pass;
}

export async function uploadAdminCampaignCover(
  file: File,
): Promise<{ key: string; url: string | null }> {
  const formData = new FormData();
  formData.append('image', file);
  return apiRequest('/admin/campaigns/cover-upload', {
    method: 'POST',
    body: formData,
  });
}

export async function uploadAdminPass(payload: {
  name: string;
  description: string;
  kind: 'PASS' | 'FICHA';
  file: File;
}): Promise<DigitalPass> {
  const formData = new FormData();
  formData.append('name', payload.name);
  formData.append('description', payload.description);
  formData.append('kind', payload.kind);
  formData.append('file', payload.file);
  const res = await apiRequest<{ pass: DigitalPass }>('/admin/passes/upload', {
    method: 'POST',
    body: formData,
  });
  return res.pass;
}

export interface GeneratedStickerVariantPreview {
  kind: 'PASS' | 'FICHA';
  label: string;
  base64: string;
  stampedPreviewBase64: string;
  mimeType: 'image/png';
  fileSize: number;
}

export interface GeneratePassPreviewResponse {
  nameSuggested: string;
  descriptionSuggested: string;
  usedAi: boolean;
  variants: GeneratedStickerVariantPreview[];
}

export async function generateAdminPassPreview(payload: {
  tipo: 'PASS' | 'FICHA' | 'BOTH';
  tematica: string;
  colores?: string;
  estilo?: string;
  eslogan?: string;
}): Promise<GeneratePassPreviewResponse> {
  return apiRequest<GeneratePassPreviewResponse>('/admin/passes/generate-preview', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function saveGeneratedAdminPasses(payload: {
  name: string;
  description: string;
  comboId?: string;
  variants: Array<{ kind: 'PASS' | 'FICHA'; base64: string }>;
}): Promise<{ passes: DigitalPass[] }> {
  return apiRequest<{ passes: DigitalPass[] }>('/admin/passes/save-generated', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function createAdminCombo(payload: {
  campaignId: string;
  name: string;
  price: number;
  passQuantity: number;
  fichaQuantity: number;
  badgeLabel?: string;
  passItems?: Array<{ digitalPassId: string; quantity: number }>;
}): Promise<unknown> {
  return apiRequest('/admin/combos', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminCombo(
  id: string,
  payload: {
    name?: string;
    price?: number;
    passQuantity?: number;
    fichaQuantity?: number;
    badgeLabel?: string | null;
    isActive?: boolean;
    passItems?: Array<{ digitalPassId: string; quantity: number }>;
  },
): Promise<unknown> {
  return apiRequest(`/admin/combos/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });
}

export async function deleteAdminCampaign(id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/admin/campaigns/${id}`, { method: 'DELETE' });
}

export async function deleteAdminCombo(
  id: string,
): Promise<{ deleted: boolean; deactivated: boolean }> {
  return apiRequest(`/admin/combos/${id}`, { method: 'DELETE' });
}

export async function deleteAdminPass(
  id: string,
): Promise<{ deleted: boolean; deactivated: boolean }> {
  return apiRequest(`/admin/passes/${id}`, { method: 'DELETE' });
}

export async function evaluateAdminCampaignWinner(
  id: string,
  payload: { winningNumber: string; notes?: string },
): Promise<CampaignWinnerResult> {
  const res = await apiRequest<{ winnerResult: CampaignWinnerResult }>(
    `/admin/campaigns/${encodeURIComponent(id)}/evaluate-winner`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.winnerResult;
}

export async function resetAdminCampaignEvaluation(
  id: string,
): Promise<{ reset: boolean; status: string }> {
  return apiRequest<{ reset: boolean; status: string }>(
    `/admin/campaigns/${encodeURIComponent(id)}/reset-evaluation`,
    { method: 'POST' },
  );
}

export interface PrizeEligibilityPayload {
  prizeType?: PrizeCategory;
  minOrderAmount?: number | null;
  amountScope?: PrizeAmountScope;
  minTickets?: number | null;
  purchaseFrom?: string | null;
  purchaseUntil?: string | null;
  requiredComboId?: string | null;
  orderChannel?: OrderChannel | null;
  drawWeightMode?: PrizeDrawWeightMode;
}

export interface PrizeEligibleSummary {
  prizeId: string;
  totalConfirmedCount: number;
  eligibleTicketsCount: number;
  eligibleCustomersCount: number;
  excludedCount: number;
  drawWeightMode: PrizeDrawWeightMode;
  eligibleCustomers: Array<{
    customerId: string;
    customerName: string;
    phone: string;
    ticketCount: number;
    totalAmount: number;
  }>;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export async function createAdminPrizes(
  payload: PrizeEligibilityPayload & {
    campaignId: string;
    name: string;
    description: string;
    estimatedValue?: number | null;
    drawAt?: string | null;
    drawReference?: string | null;
    quantity?: number;
  },
): Promise<AdminCampaignPrize[]> {
  const res = await apiRequest<{ prizes: AdminCampaignPrize[] }>('/admin/prizes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.prizes;
}

export async function createAdminDailyPrizeSeries(
  payload: PrizeEligibilityPayload & {
    campaignId: string;
    name: string;
    description: string;
    estimatedValue?: number | null;
    drawReference?: string | null;
    startDate: string;
    endDate: string;
    drawTime: string;
  },
): Promise<{ prizes: AdminCampaignPrize[]; count: number }> {
  return apiRequest<{ prizes: AdminCampaignPrize[]; count: number }>('/admin/prizes/batch-daily', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateAdminPrize(
  id: string,
  payload: PrizeEligibilityPayload & {
    name?: string;
    description?: string;
    estimatedValue?: number | null;
    drawAt?: string | null;
    drawReference?: string | null;
  },
): Promise<AdminCampaignPrize> {
  const res = await apiRequest<{ prize: AdminCampaignPrize }>(
    `/admin/prizes/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return res.prize;
}

export async function getAdminPrizeEligibleSummary(
  prizeId: string,
  options?:
    | boolean
    | {
        allowDuplicateOrder?: boolean;
        search?: string;
        page?: number;
        limit?: number;
      },
): Promise<PrizeEligibleSummary> {
  const opts =
    typeof options === 'boolean' ? { allowDuplicateOrder: options } : (options ?? {});
  const params = new URLSearchParams({
    allowDuplicateOrder: opts.allowDuplicateOrder ? 'true' : 'false',
  });
  if (opts.search?.trim()) params.set('search', opts.search.trim());
  if (opts.page) params.set('page', String(opts.page));
  if (opts.limit) params.set('limit', String(opts.limit));

  const res = await apiRequest<{ summary: PrizeEligibleSummary }>(
    `/admin/prizes/${encodeURIComponent(prizeId)}/eligible-summary?${params.toString()}`,
  );
  return res.summary;
}

export async function deleteAdminPrize(id: string): Promise<{ deleted: boolean }> {
  return apiRequest(`/admin/prizes/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function evaluateAdminPrizeWinner(
  prizeId: string,
  payload: { winningNumber: string; notes?: string; allowDuplicateOrder?: boolean },
): Promise<PrizeWinnerEvaluationResult> {
  const res = await apiRequest<{ result: PrizeWinnerEvaluationResult }>(
    `/admin/prizes/${encodeURIComponent(prizeId)}/evaluate-winner`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.result;
}

export async function drawRandomAdminPrizeWinner(
  prizeId: string,
  payload: { notes?: string; allowDuplicateOrder?: boolean } = {},
): Promise<PrizeWinnerEvaluationResult> {
  const res = await apiRequest<{ result: PrizeWinnerEvaluationResult }>(
    `/admin/prizes/${encodeURIComponent(prizeId)}/draw-random`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.result;
}

export async function resetAdminPrizeEvaluation(
  prizeId: string,
): Promise<{ reset: boolean }> {
  return apiRequest<{ reset: boolean }>(
    `/admin/prizes/${encodeURIComponent(prizeId)}/reset`,
    {
      method: 'POST',
    },
  );
}

export interface PrizeWinnerEmailNotificationResult {
  sent: boolean;
  skippedReason?: 'RESEND_NOT_CONFIGURED' | 'ALREADY_SENT';
  errorMessage?: string;
  recipientEmail: string;
}

export async function notifyAdminPrizeWinnerEmail(
  prizeId: string,
  forceResend = false,
): Promise<PrizeWinnerEmailNotificationResult> {
  return apiRequest<PrizeWinnerEmailNotificationResult>(
    `/admin/prizes/${encodeURIComponent(prizeId)}/notify-email`,
    {
      method: 'POST',
      body: JSON.stringify({ forceResend }),
    },
  );
}

export async function getAdminPassPreviewUrl(passId: string): Promise<{
  url: string;
  expiresInSeconds: number;
  name: string;
  mimeType: string;
}> {
  return apiRequest<{
    url: string;
    expiresInSeconds: number;
    name: string;
    mimeType: string;
  }>(`/admin/passes/${encodeURIComponent(passId)}/preview`);
}

export interface CampaignCategoryItem {
  id: string;
  name: string;
  slug: string;
  isActive: boolean;
  sortOrder: number;
  _count?: { campaigns: number };
}

export async function listAdminCategories(activeOnly = false): Promise<CampaignCategoryItem[]> {
  const res = await apiRequest<{ categories: CampaignCategoryItem[] }>(
    `/admin/categories${activeOnly ? '?activeOnly=true' : ''}`,
  );
  return res.categories;
}

export async function createAdminCategory(payload: {
  name: string;
  sortOrder?: number;
}): Promise<CampaignCategoryItem> {
  const res = await apiRequest<{ category: CampaignCategoryItem }>('/admin/categories', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return res.category;
}

export async function updateAdminCategory(
  id: string,
  payload: { name?: string; isActive?: boolean; sortOrder?: number },
): Promise<CampaignCategoryItem> {
  const res = await apiRequest<{ category: CampaignCategoryItem }>(
    `/admin/categories/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return res.category;
}

export interface DrawWinnerItem {
  id: string;
  campaignId: string;
  prizeId: string | null;
  orderId: string | null;
  sourceType: WinnerSourceType;
  winningNumber: string;
  evaluatedAt: string;
  deliveryStatus: WinnerDeliveryStatus;
  contactedAt: string | null;
  deliveredAt: string | null;
  deliveryNotes: string | null;
  campaign: {
    id: string;
    title: string;
    slug: string;
    drawReference: string | null;
  };
  prize: {
    id: string;
    name: string;
    description: string;
    estimatedValue: number | null;
    drawReference: string | null;
  } | null;
  order: {
    id: string;
    publicReference: string;
    totalAmount: number;
    customer: {
      fullName: string;
      phone: string;
      email: string | null;
    };
  } | null;
}

export async function listAdminDrawWinners(filters?: {
  campaignId?: string;
  deliveryStatus?: WinnerDeliveryStatus;
  includeReverted?: boolean;
}): Promise<DrawWinnerItem[]> {
  const params = new URLSearchParams();
  if (filters?.campaignId) params.set('campaignId', filters.campaignId);
  if (filters?.deliveryStatus) params.set('deliveryStatus', filters.deliveryStatus);
  if (filters?.includeReverted) params.set('includeReverted', 'true');
  const query = params.toString();
  const res = await apiRequest<{ winners: DrawWinnerItem[] }>(
    `/admin/winners${query ? `?${query}` : ''}`,
  );
  return res.winners;
}

export async function updateAdminWinnerDelivery(
  winnerId: string,
  payload: { deliveryStatus: WinnerDeliveryStatus; deliveryNotes?: string | null },
): Promise<DrawWinnerItem> {
  const res = await apiRequest<{ winner: DrawWinnerItem }>(
    `/admin/winners/${encodeURIComponent(winnerId)}/delivery`,
    {
      method: 'PATCH',
      body: JSON.stringify(payload),
    },
  );
  return res.winner;
}
