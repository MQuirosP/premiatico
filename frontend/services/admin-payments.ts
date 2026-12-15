import { apiRequest } from '@/lib/api';

export interface AdminPaymentRow {
  id: string;
  amount: number;
  status: string;
  method?: string;
  rejectionReason?: string | null;
  createdAt: string;
  order: {
    id: string;
    publicReference: string;
    status: string;
    channel?: 'WEB' | 'PARTNER' | 'SELLER';
    partnerCode?: string | null;
    seller?: { id: string; name: string } | null;
    customer: { fullName: string; email: string | null; phone: string };
    campaign: { title: string; slug: string; status?: string };
    items?: Array<{ comboNameSnapshot: string; fichaQuantitySnapshot: number }>;
    participations?: Array<{ number: string; status: string }>;
  };
  proofs: Array<{ id: string; mimeType: string; signedUrl: string | null }>;
}

export function listAdminPaymentsRequest(params: {
  limit?: number;
  status?: string;
  campaign?: string;
  channel?: string;
  q?: string;
  cursor?: string | null;
}) {
  const search = new URLSearchParams({ limit: String(params.limit ?? 20) });
  if (params.status && params.status !== 'ALL') search.set('status', params.status);
  if (params.campaign && params.campaign !== 'ALL') search.set('campaign', params.campaign);
  if (params.channel && params.channel !== 'ALL') search.set('channel', params.channel);
  if (params.q) search.set('q', params.q);
  if (params.cursor) search.set('cursor', params.cursor);

  return apiRequest<{
    payments: AdminPaymentRow[];
    nextCursor: string | null;
    hasMore: boolean;
  }>(`/admin/payments?${search.toString()}`);
}

export function approveAdminPaymentRequest(paymentId: string, reviewNotes?: string) {
  return apiRequest(`/admin/payments/${encodeURIComponent(paymentId)}/approve`, {
    method: 'POST',
    body: JSON.stringify(reviewNotes ? { reviewNotes } : {}),
  });
}

export function uploadAdminPaymentProofRequest(paymentId: string, file: File) {
  const formData = new FormData();
  formData.append('proof', file);
  return apiRequest(`/admin/payments/${encodeURIComponent(paymentId)}/proof`, {
    method: 'POST',
    body: formData,
  });
}

export function rejectAdminPaymentRequest(paymentId: string, rejectionReason: string) {
  return apiRequest(`/admin/payments/${encodeURIComponent(paymentId)}/reject`, {
    method: 'POST',
    body: JSON.stringify({ rejectionReason }),
  });
}
