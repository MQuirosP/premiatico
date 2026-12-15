import { apiRequest } from '@/lib/api';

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
  salesBreakdownToday?: {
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
    totalSinpeToday: number;
    totalCashToday: number;
    totalTodayRevenue: number;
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
    drawAt: string | null;
    endAt: string;
    drawMode: string;
    pendingPrizesCount: number;
  }>;
  operationsAlerts?: {
    pendingSinpeCount: number;
    pendingDeliveriesCount: number;
    overduePrizesCount: number;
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

export function getAdminDashboardRequest(): Promise<DashboardStats> {
  return apiRequest<DashboardStats>('/admin/dashboard');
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
  createdAt: string;
  actor: { name: string; email: string } | null;
}

export interface AuditResponse {
  logs: AuditRow[];
  nextCursor: string | null;
  hasMore: boolean;
}

export function listAdminAuditLogsRequest(params?: { limit?: number; cursor?: string | null }) {
  const search = new URLSearchParams({ limit: String(params?.limit ?? 20) });
  if (params?.cursor) search.set('cursor', params.cursor);
  return apiRequest<AuditResponse>(`/admin/audit?${search.toString()}`);
}
