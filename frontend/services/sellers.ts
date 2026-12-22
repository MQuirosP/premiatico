import { apiRequest } from '@/lib/api';

export interface PosCampaign {
  id: string;
  slug: string;
  title: string;
  totalFichas: number;
  digits: number;
  enableInverseNumbers: boolean;
  allowManualSelection?: boolean;
  maxRegenerations?: number;
  endAt: string;
  drawAt: string | null;
  remainingFichas: number;
  combos: Array<{
    id: string;
    name: string;
    description: string | null;
    price: number;
    passQuantity: number;
    fichaQuantity: number;
    badgeLabel: string | null;
  }>;
}

export interface SellerOrderCreated {
  orderId: string;
  publicReference: string;
  accessToken: string;
  trackingUrl: string;
  status: string;
  paymentId: string;
  paymentMethod: 'CASH' | 'SINPE_MOVIL';
  totalAmount: number;
  commissionRateBps: number;
  commissionAmount: number;
  netPlatformAmount: number;
  expiresAt: string;
  numbers: string[];
  campaignTitle: string;
  comboName: string;
  customer: { fullName: string; phone: string };
  sinpeInstructions: {
    receiverPhone: string;
    receiverHolder: string;
    receiverBank: string | null;
    instructions: string;
    detailNotice: string | null;
  } | null;
}

export interface SellerOrderRecord {
  id: string;
  publicReference: string;
  status: string;
  totalAmount: number;
  commissionRateBps: number;
  commissionAmount: number;
  netPlatformAmount: number;
  createdAt: string;
  confirmedAt: string | null;
  customer: { fullName: string; phone: string; email: string | null };
  campaign: { id: string; title: string; slug: string; status: string };
  items: Array<{ comboNameSnapshot: string; quantity: number; fichaQuantitySnapshot: number }>;
  participations: Array<{ number: string; status: string }>;
  payments: Array<{ id: string; method: string; status: string; amount: number }>;
}

export type SellerMovementType =
  | 'OPENING_FUND'
  | 'FUND_RETURN'
  | 'CASH_SALE'
  | 'SINPE_COMMISSION'
  | 'COLLECTION'
  | 'PAYOUT'
  | 'ORDER_REVERSAL'
  | 'ADJUSTMENT';

export interface SellerAccountMovementRecord {
  id: string;
  sellerId: string;
  orderId: string | null;
  type: SellerMovementType;
  amount: number;
  balanceAfter: number;
  notes: string | null;
  isReversed?: boolean;
  createdAt: string;
  order?: {
    publicReference: string;
    totalAmount: number;
    commissionAmount?: number;
    campaign?: { title: string } | null;
    payments?: Array<{ method: string }>;
  } | null;
  createdBy?: { name: string } | null;
}

export interface SellerAccountSummary {
  seller: {
    id: string;
    name: string;
    username: string | null;
    email: string;
    role: string;
    isActive: boolean;
    defaultCommissionBps: number;
    cashFundAmount: number;
  };
  currentBalance: number;
  operationalBalance: number;
  confirmedSalesCount: number;
  confirmedSalesTotal: number;
  confirmedCashTotal?: number;
  confirmedSinpeTotal?: number;
  confirmedCommissionTotal: number;
  totalCollections?: number;
  totalPayouts?: number;
  movements: SellerAccountMovementRecord[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface SellerReportRow {
  sellerId: string;
  name: string;
  username: string | null;
  email: string;
  isActive: boolean;
  defaultCommissionBps: number;
  cashFundAmount: number;
  currentBalance: number;
  confirmedOrdersCount: number;
  pendingSinpeCount: number;
  fichasSold: number;
  cashSales: number;
  sinpeSales: number;
  grossSales: number;
  commissionEarned: number;
  netPlatform: number;
  collections: number;
  payouts: number;
}

export interface SellerReportResponse {
  rows: SellerReportRow[];
  totals: {
    grossSales: number;
    cashSales: number;
    sinpeSales: number;
    commissionEarned: number;
    netPlatform: number;
    totalBalance: number;
    totalCashFund: number;
    totalFichas: number;
    totalOrders: number;
  };
}

export async function listPosCampaignsRequest(): Promise<PosCampaign[]> {
  const res = await apiRequest<{ campaigns: PosCampaign[] }>('/admin/seller/campaigns');
  return res.campaigns;
}

export async function previewSellerRandomNumbersRequest(
  campaignId: string,
  payload: { fichaQuantity: number; includeInverse: boolean },
): Promise<{ numbers: string[] }> {
  return apiRequest<{ numbers: string[] }>(
    `/admin/seller/campaigns/${encodeURIComponent(campaignId)}/preview-random`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function createSellerOrderRequest(payload: {
  campaignId: string;
  comboId: string;
  quantity: number;
  selectionMode: 'RANDOM' | 'MANUAL';
  selectedNumbers?: string[];
  includeInverse: boolean;
  paymentMethod: 'CASH' | 'SINPE_MOVIL';
  idempotencyKey?: string;
  customer: {
    fullName: string;
    phone: string;
    email?: string | null;
  };
}): Promise<SellerOrderCreated> {
  return apiRequest<SellerOrderCreated>('/admin/seller/orders', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function uploadSellerProofRequest(payload: {
  publicReference: string;
  file: File;
}): Promise<{ orderId: string; publicReference: string; status: string }> {
  const formData = new FormData();
  formData.append('file', payload.file);
  return apiRequest<{ orderId: string; publicReference: string; status: string }>(
    `/admin/seller/orders/${encodeURIComponent(payload.publicReference)}/proof`,
    {
      method: 'POST',
      body: formData,
    },
  );
}

export interface SellerOrdersListResponse {
  orders: SellerOrderRecord[];
  nextCursor: string | null;
  hasMore: boolean;
  summary?: {
    ordersCount: number;
    totalAmount: number;
    totalCommission: number;
  };
  campaigns?: Array<{ id: string; title: string }>;
}

export async function cancelSellerOrderRequest(publicReference: string): Promise<{
  orderId: string;
  publicReference: string;
  status: 'CANCELLED';
}> {
  return apiRequest<{
    orderId: string;
    publicReference: string;
    status: 'CANCELLED';
  }>(`/admin/seller/orders/${encodeURIComponent(publicReference)}/cancel`, {
    method: 'POST',
  });
}

export async function getSellerOrderStatusRequest(publicReference: string): Promise<{
  publicReference: string;
  status: string;
  paymentStatus: string;
  hasProof: boolean;
}> {
  return apiRequest<{
    publicReference: string;
    status: string;
    paymentStatus: string;
    hasProof: boolean;
  }>(`/admin/seller/orders/${encodeURIComponent(publicReference)}/status`);
}

export async function listSellerOrdersRequest(params?: {
  limit?: number;
  cursor?: string | null;
  q?: string;
  status?: string;
  paymentMethod?: string;
  campaignId?: string;
  from?: string;
  to?: string;
}): Promise<SellerOrdersListResponse> {
  const qs = new URLSearchParams({ limit: String(params?.limit ?? 20) });
  if (params?.cursor) qs.set('cursor', params.cursor);
  if (params?.q?.trim()) qs.set('q', params.q.trim());
  if (params?.status) qs.set('status', params.status);
  if (params?.paymentMethod) qs.set('paymentMethod', params.paymentMethod);
  if (params?.campaignId) qs.set('campaignId', params.campaignId);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  return apiRequest<SellerOrdersListResponse>(`/admin/seller/orders?${qs.toString()}`);
}

export async function getSellerAccountRequest(params?: {
  limit?: number;
  cursor?: string | null;
  type?: SellerMovementType | '';
  from?: string;
  to?: string;
}): Promise<SellerAccountSummary> {
  const qs = new URLSearchParams({ limit: String(params?.limit ?? 20) });
  if (params?.cursor) qs.set('cursor', params.cursor);
  if (params?.type) qs.set('type', params.type);
  if (params?.from) qs.set('from', params.from);
  if (params?.to) qs.set('to', params.to);
  return apiRequest<SellerAccountSummary>(`/admin/seller/account?${qs.toString()}`);
}

export async function listCommissionMatrixRequest() {
  return apiRequest<{
    sellers: Array<{
      id: string;
      name: string;
      username: string | null;
      email: string;
      isActive: boolean;
      defaultCommissionBps: number;
      cashFundAmount: number;
    }>;
    campaigns: Array<{ id: string; title: string; slug: string; status: string }>;
    overrides: Array<{
      id: string;
      sellerId: string;
      campaignId: string;
      commissionBps: number;
      seller: { id: string; name: string };
      campaign: { id: string; title: string; status: string };
    }>;
  }>('/admin/sellers/commissions');
}

export async function upsertCampaignCommissionRequest(payload: {
  sellerId: string;
  campaignId: string;
  commissionBps: number;
}) {
  return apiRequest('/admin/sellers/commissions', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteCampaignCommissionRequest(sellerId: string, campaignId: string) {
  return apiRequest(
    `/admin/sellers/commissions/${encodeURIComponent(sellerId)}/${encodeURIComponent(campaignId)}`,
    { method: 'DELETE' },
  );
}

export async function getSellersReportRequest(filters?: {
  campaignId?: string;
  sellerId?: string;
  from?: string;
  to?: string;
}): Promise<SellerReportResponse> {
  const params = new URLSearchParams();
  if (filters?.campaignId) params.set('campaignId', filters.campaignId);
  if (filters?.sellerId) params.set('sellerId', filters.sellerId);
  if (filters?.from) params.set('from', filters.from);
  if (filters?.to) params.set('to', filters.to);
  const qs = params.toString();
  return apiRequest<SellerReportResponse>(`/admin/sellers/reports${qs ? `?${qs}` : ''}`);
}

export async function getAdminSellerAccountRequest(
  sellerId: string,
  params?: { limit?: number; cursor?: string | null },
): Promise<SellerAccountSummary> {
  const qs = new URLSearchParams({ limit: String(params?.limit ?? 20) });
  if (params?.cursor) qs.set('cursor', params.cursor);
  return apiRequest<SellerAccountSummary>(
    `/admin/sellers/${encodeURIComponent(sellerId)}/account?${qs.toString()}`,
  );
}

export async function createSellerMovementRequest(
  sellerId: string,
  payload: {
    type: 'OPENING_FUND' | 'FUND_RETURN' | 'COLLECTION' | 'PAYOUT' | 'ADJUSTMENT';
    amount: number;
    campaignId?: string;
    notes?: string;
  },
) {
  return apiRequest(`/admin/sellers/${encodeURIComponent(sellerId)}/movements`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reverseSellerMovementRequest(
  sellerId: string,
  movementId: string,
  reason?: string,
) {
  return apiRequest(
    `/admin/sellers/${encodeURIComponent(sellerId)}/movements/${encodeURIComponent(movementId)}/reverse`,
    {
      method: 'POST',
      body: JSON.stringify(reason ? { reason } : {}),
    },
  );
}

export type SellerSettlementStatus = 'SETTLED' | 'DEFAULTED' | 'REVERSED';
export type CampaignSellerSettlementRowStatus =
  | 'PENDING'
  | 'BALANCED'
  | 'SETTLED'
  | 'REOPENED'
  | 'DEFAULTED'
  | 'RECOVERED'
  | 'NO_ACTIVITY';

export interface SellerCampaignSettlementRecord {
  id: string;
  campaignId: string;
  sellerId: string;
  status: SellerSettlementStatus;
  grossSales: number;
  cashSales: number;
  sinpeSales: number;
  commissionEarned: number;
  netCashToCollect: number;
  priorCollections: number;
  priorPayouts: number;
  settledAmount: number;
  unpaidAmount: number;
  heldFundAmount: number;
  fundReturnedAmount: number;
  notes: string | null;
  settledAt: string;
  reversedAt: string | null;
  reversalReason: string | null;
  settledBy?: { id: string; name: string } | null;
  reversedBy?: { id: string; name: string } | null;
  campaign?: { id: string; title: string; slug: string; status: string };
}

export interface CampaignSettlementSummaryRow {
  seller: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    cashFundAmount: number;
  };
  confirmedOrdersCount: number;
  pendingOrdersCount: number;
  grossSales: number;
  cashSales: number;
  sinpeSales: number;
  commissionEarned: number;
  netCashToCollect: number;
  priorCollections: number;
  priorPayouts: number;
  netCampaignBalance: number;
  rowStatus: CampaignSellerSettlementRowStatus;
  activeSettlement: SellerCampaignSettlementRecord | null;
  lastReversedSettlement: SellerCampaignSettlementRecord | null;
}

export interface CampaignSettlementSummaryResponse {
  campaign: {
    id: string;
    title: string;
    slug: string;
    status: string;
    endAt: string;
    drawAt: string | null;
  };
  rows: CampaignSettlementSummaryRow[];
  totals: {
    grossSales: number;
    commissionEarned: number;
    pendingCollect: number;
    pendingPayout: number;
    settledCount: number;
    defaultedCount: number;
    pendingCount: number;
  };
}

export interface SettlementOverviewCampaign {
  campaign: {
    id: string;
    title: string;
    slug: string;
    status: string;
    endAt: string;
    drawAt: string | null;
  };
  accountingStatus: 'OPEN' | 'SETTLED';
  pendingSellersCount: number;
  settledSellersCount: number;
  defaultedSellersCount: number;
  pendingOrdersCount: number;
  grossSales: number;
  commissionEarned: number;
  collectedTotal: number;
  paidOutTotal: number;
  pendingCollect: number;
  pendingPayout: number;
  defaultedUnpaidTotal: number;
  lastSettledAt: string | null;
}

export interface SettlementsOverviewResponse {
  pendingCampaigns: SettlementOverviewCampaign[];
  settledCampaigns: SettlementOverviewCampaign[];
  totals: {
    pendingCampaignsCount: number;
    settledCampaignsCount: number;
    pendingCollect: number;
    pendingPayout: number;
    defaultedUnpaidTotal: number;
    collectedTotal: number;
    paidOutTotal: number;
  };
}

export async function getSettlementsOverviewRequest(): Promise<SettlementsOverviewResponse> {
  return apiRequest<SettlementsOverviewResponse>('/admin/sellers/settlements/overview');
}

export async function getCampaignSettlementSummaryRequest(
  campaignId: string,
): Promise<CampaignSettlementSummaryResponse> {
  return apiRequest<CampaignSettlementSummaryResponse>(
    `/admin/sellers/settlements?campaignId=${encodeURIComponent(campaignId)}`,
  );
}

export async function settleSellerCampaignRequest(payload: {
  campaignId: string;
  sellerId: string;
  mode: 'SETTLE' | 'DEFAULT_BLOCK';
  includeFundReturn?: boolean;
  notes?: string;
}) {
  return apiRequest<{ settlement: SellerCampaignSettlementRecord }>('/admin/sellers/settlements', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function reverseSellerCampaignSettlementRequest(
  settlementId: string,
  reason?: string,
) {
  return apiRequest<{ settlement: SellerCampaignSettlementRecord }>(
    `/admin/sellers/settlements/${encodeURIComponent(settlementId)}/reverse`,
    {
      method: 'POST',
      body: JSON.stringify(reason ? { reason } : {}),
    },
  );
}

export async function listSellerOwnSettlementsRequest(): Promise<{
  settlements: SellerCampaignSettlementRecord[];
}> {
  return apiRequest<{ settlements: SellerCampaignSettlementRecord[] }>(
    '/admin/seller/settlements',
  );
}
