import { apiRequest } from '@/lib/api';

export interface ChannelBreakdownBucket {
  webRevenue: number;
  webOrders: number;
  webSinpeRevenue: number;
  webSinpeOrders: number;
  sellerRevenue: number;
  sellerOrders: number;
  sellerCashRevenue: number;
  sellerCashOrders: number;
  sellerSinpeRevenue: number;
  sellerSinpeOrders: number;
  partnerRevenue: number;
  partnerOrders: number;
  totalSinpe?: number;
  totalCash?: number;
  totalRevenue?: number;
  totalSinpeToday: number;
  totalCashToday: number;
  totalTodayRevenue: number;
}

export interface DashboardStats {
  activeCampaigns: number;
  todayOrders: number;
  confirmedSalesTotal: number;
  pendingPayments: number;
  confirmedFichas: number;
  executiveKpis?: {
    confirmedOrdersCount: number;
    averageOrderValue: number;
    estimatedNetProfit: number;
    netMarginBps: number;
    netSellerLiquidity: number;
    todaySummary: {
      confirmedCount: number;
      underReviewCount: number;
      pendingPaymentCount: number;
      pendingReviewAmount: number;
    };
  };
  cashAndSellers?: {
    activeSellersCount: number;
    totalCashFundAssigned: number;
    totalCollected: number;
    totalPaidOut: number;
    totalPendingCollection: number;
    pendingCollectionSellersCount: number;
    totalOwedToSellers: number;
    owedToSellersCount: number;
    settledSellersCount: number;
    topSellers: Array<{
      id: string;
      name: string;
      cashFundAmount: number;
      currentBalance: number;
      todaySalesAmount: number;
      todaySalesCount: number;
    }>;
  };
  salesBreakdownToday?: ChannelBreakdownBucket;
  salesBreakdownByPeriod?: {
    today: ChannelBreakdownBucket;
    week: ChannelBreakdownBucket;
    month: ChannelBreakdownBucket;
    all: ChannelBreakdownBucket;
  };
  activeCampaignsOverview?: Array<{
    id: string;
    title: string;
    slug: string;
    totalFichas: number;
    confirmedFichas: number;
    reservedFichas: number;
    confirmedRevenue: number;
    sellerCommissions: number;
    totalExpenses: number;
    channelBreakdown?: {
      webSinpeRevenue: number;
      sellerCashRevenue: number;
      sellerSinpeRevenue: number;
      partnerRevenue: number;
    };
    drawAt: string | null;
    endAt: string;
    drawMode: string;
    pendingPrizesCount: number;
  }>;
  scopeCampaigns?: Array<{
    id: string;
    title: string;
    status: string;
  }>;
  operationsAlerts?: {
    pendingSinpeCount: number;
    pendingDeliveriesCount: number;
    overduePrizesCount: number;
    firstOverdueCampaignId?: string | null;
    nextDraw: {
      id: string;
      campaignId: string;
      campaignTitle: string;
      name: string;
      prizeType: string;
      drawAt: string | null;
    } | null;
  };
}

export type DashboardScope = 'ACTIVE_ONLY' | 'FINISHED' | 'ALL';

export function getAdminDashboardRequest(
  scope: DashboardScope = 'ACTIVE_ONLY',
  campaignId?: string,
): Promise<DashboardStats> {
  const params = new URLSearchParams({ scope });
  if (campaignId) {
    params.set('campaignId', campaignId);
  }
  return apiRequest<DashboardStats>(`/admin/dashboard?${params.toString()}`);
}

export interface CustomerOrderRow {
  id: string;
  publicReference: string;
  status: string;
  campaign: { title: string };
  items: Array<{ comboNameSnapshot: string }>;
  participations: Array<{ number: string; status: string }>;
}

export interface CustomerRow {
  id: string;
  fullName: string;
  email: string | null;
  phone: string;
  createdAt: string;
  _count: { orders: number };
}

export type OrderFilter = 'ALL' | 'WITH_CONFIRMED' | 'WITH_PENDING' | 'NO_ORDERS';
export type CustomerSortBy = 'recent' | 'oldest' | 'name_asc' | 'name_desc' | 'most_orders';

export function listAdminCustomersRequest(params: {
  limit: string;
  orderFilter: OrderFilter;
  sortBy: CustomerSortBy;
  q?: string;
  campaignId?: string;
  cursor?: string | null;
}) {
  const search = new URLSearchParams({
    limit: params.limit,
    orderFilter: params.orderFilter,
    sortBy: params.sortBy,
  });
  if (params.q) search.set('q', params.q);
  if (params.campaignId) search.set('campaignId', params.campaignId);
  if (params.cursor) search.set('cursor', params.cursor);
  return apiRequest<{
    customers: CustomerRow[];
    nextCursor: string | null;
    hasMore: boolean;
    totalMatching: number;
  }>(`/admin/customers?${search.toString()}`);
}

export function getAdminCustomerOrdersRequest(customerId: string) {
  return apiRequest<{ orders: CustomerOrderRow[] }>(
    `/admin/customers/${encodeURIComponent(customerId)}/orders`,
  );
}

export function updateAdminCustomerRequest(payload: {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
}) {
  return apiRequest<{ customer: CustomerRow; duplicateWarning: string | null }>(
    `/admin/customers/${encodeURIComponent(payload.id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({
        fullName: payload.fullName,
        phone: payload.phone,
        email: payload.email,
      }),
    },
  );
}

export interface AuditRow {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  actor: { id?: string; name: string; email: string; role?: string } | null;
}

export interface AuditFacets {
  actors: Array<{ id: string; name: string; email: string; role: string }>;
  entityTypes: string[];
  actions: string[];
}

export interface AuditResponse {
  logs: AuditRow[];
  nextCursor: string | null;
  hasMore: boolean;
  facets?: AuditFacets;
}

export interface AuditLogQueryParams {
  limit?: number;
  cursor?: string | null;
  q?: string;
  actorId?: string;
  entityType?: string;
  action?: string;
  from?: string;
  to?: string;
  includeFacets?: boolean;
}

export function listAdminAuditLogsRequest(params?: AuditLogQueryParams) {
  const search = new URLSearchParams({ limit: String(params?.limit ?? 20) });
  if (params?.cursor) search.set('cursor', params.cursor);
  if (params?.q?.trim()) search.set('q', params.q.trim());
  if (params?.actorId) search.set('actorId', params.actorId);
  if (params?.entityType) search.set('entityType', params.entityType);
  if (params?.action) search.set('action', params.action);
  if (params?.from) search.set('from', params.from);
  if (params?.to) search.set('to', params.to);
  if (params?.includeFacets) search.set('includeFacets', '1');
  return apiRequest<AuditResponse>(`/admin/audit?${search.toString()}`);
}

export interface SellerLedgerEntry {
  id: string;
  createdAt: string;
  type:
    | 'OPENING_FUND'
    | 'FUND_RETURN'
    | 'CASH_SALE'
    | 'SINPE_COMMISSION'
    | 'COLLECTION'
    | 'PAYOUT'
    | 'ORDER_REVERSAL'
    | 'ADJUSTMENT';
  amount: number;
  balanceAfter: number;
  notes: string | null;
  orderReference: string | null;
  campaignTitle: string | null;
  paymentMethod: string | null;
  orderTotalAmount: number | null;
  commissionAmount: number | null;
  createdByName: string | null;
}

export interface SellerLedgerReport {
  seller: {
    id: string;
    name: string;
    email: string;
    isActive: boolean;
    defaultCommissionBps: number;
    cashFundAmount: number;
    globalCurrentBalance: number;
  };
  isCampaignFiltered: boolean;
  openingBalance: number;
  closingBalance: number;
  summary: {
    totalCashSales: number;
    totalSinpeSales: number;
    totalCommission: number;
    totalCollections: number;
    totalPayouts: number;
    netPeriodImpact: number;
    entriesCount: number;
  };
  entries: SellerLedgerEntry[];
}

export function getSellerLedgerReportRequest(params: {
  sellerId: string;
  campaignId?: string;
  from?: string;
  to?: string;
}) {
  const search = new URLSearchParams({ sellerId: params.sellerId });
  if (params.campaignId) search.set('campaignId', params.campaignId);
  if (params.from) search.set('from', params.from);
  if (params.to) search.set('to', params.to);
  return apiRequest<SellerLedgerReport>(`/admin/reports/seller-ledger?${search.toString()}`);
}

export interface AccountingSummaryReport {
  summary: {
    ordersCount: number;
    totalGross: number;
    totalCommissions: number;
    totalExpenses: number;
    netProfit: number;
  };
  channelBreakdown: {
    webSinpe: { count: number; gross: number };
    sellerCash: { count: number; gross: number; commission: number };
    sellerSinpe: { count: number; gross: number; commission: number };
    partner: { count: number; gross: number };
  };
  expensesByCategory: Record<string, { count: number; total: number }>;
  expenses: Array<{
    id: string;
    category: string;
    description: string;
    amount: number;
    createdAt: string;
    campaign: { id: string; title: string };
  }>;
  orders: Array<{
    id: string;
    reference: string;
    createdAt: string;
    campaignTitle: string;
    customerName: string;
    customerPhone: string;
    channel: string;
    paymentMethod: string;
    sellerName: string | null;
    sinpeReference: string | null;
    totalAmount: number;
    sellerCommissionAmount: number;
    netCompanyAmount: number;
  }>;
}

export function getAccountingSummaryReportRequest(params?: {
  campaignId?: string;
  from?: string;
  to?: string;
}) {
  const search = new URLSearchParams();
  if (params?.campaignId) search.set('campaignId', params.campaignId);
  if (params?.from) search.set('from', params.from);
  if (params?.to) search.set('to', params.to);
  const qs = search.toString();
  return apiRequest<AccountingSummaryReport>(
    `/admin/reports/accounting-summary${qs ? `?${qs}` : ''}`,
  );
}
