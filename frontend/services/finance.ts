import { apiRequest } from '@/lib/api';

export type CampaignExpenseCategory = 'PRIZE' | 'MARKETING' | 'OPERATIONAL' | 'OTHER';

export interface CampaignExpenseRecord {
  id: string;
  campaignId: string;
  category: CampaignExpenseCategory;
  description: string;
  amount: number;
  createdAt: string;
  createdBy?: { name: string } | null;
}

export interface CampaignFinanceRow {
  campaignId: string;
  title: string;
  slug: string;
  status: string;
  totalFichas: number;
  confirmedFichas: number;
  drawAt: string | null;
  endAt: string;
  confirmedOrdersCount: number;
  webRevenue: number;
  sellerRevenue: number;
  partnerRevenue: number;
  grossRevenue: number;
  sellerCommissions: number;
  netRevenue: number;
  prizeCosts: number;
  marketingCosts: number;
  operationalCosts: number;
  otherCosts: number;
  totalCosts: number;
  netProfit: number;
  marginBps: number;
  accountsReceivable: number;
  accountsPayable: number;
  defaultedUnpaid: number;
  heldFunds: number;
  realizedCashProfit: number;
  pendingSellerOrdersCount: number;
  unsettledSellersCount: number;
  accountingClosed: boolean;
  expenses: CampaignExpenseRecord[];
}

export interface CampaignsFinanceSummary {
  campaigns: CampaignFinanceRow[];
  totals: {
    grossRevenue: number;
    sellerCommissions: number;
    netRevenue: number;
    totalCosts: number;
    netProfit: number;
    accountsReceivable: number;
    accountsPayable: number;
    defaultedUnpaid: number;
    realizedCashProfit: number;
  };
}

export interface FinanceCampaignIndexItem {
  id: string;
  title: string;
  slug: string;
  status: string;
  drawAt: string | null;
  endAt: string;
  accountingClosed: boolean;
}

export async function getFinanceCampaignIndexRequest(): Promise<{
  campaigns: FinanceCampaignIndexItem[];
}> {
  return apiRequest<{ campaigns: FinanceCampaignIndexItem[] }>('/admin/finance/campaigns/index');
}

export async function getCampaignsFinanceSummaryRequest(
  campaignId?: string,
): Promise<CampaignsFinanceSummary> {
  const qs = campaignId ? `?campaignId=${encodeURIComponent(campaignId)}` : '';
  return apiRequest<CampaignsFinanceSummary>(`/admin/finance/campaigns${qs}`);
}

export async function createCampaignExpenseRequest(
  campaignId: string,
  payload: {
    category: CampaignExpenseCategory;
    description: string;
    amount: number;
  },
): Promise<{ expense: CampaignExpenseRecord }> {
  return apiRequest<{ expense: CampaignExpenseRecord }>(
    `/admin/finance/campaigns/${encodeURIComponent(campaignId)}/expenses`,
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
}

export async function deleteCampaignExpenseRequest(expenseId: string): Promise<void> {
  await apiRequest(`/admin/finance/expenses/${encodeURIComponent(expenseId)}`, {
    method: 'DELETE',
  });
}
