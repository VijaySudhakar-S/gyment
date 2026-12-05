import apiClient from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type {
  BillingCycle,
  BillingFlag,
  BillingSettings,
  ExpireSubscriptionsResult,
  GymBillingData,
  GymInvoice,
  InvoiceDetail,
  InvoicePaymentStatus,
  PaymentMethod,
  RecordPaymentPayload,
  RenewPayload,
  SubscriptionItem,
  SubscriptionKPIs,
  SubscriptionListParams,
  SubscriptionPaymentItem,
  SubscriptionsResponseData,
  UpgradePayload,
  UpgradePreview,
  UpgradeResult,
} from '@/types/subscription';

// Re-exported so existing `from '@/lib/api/superadmin/subscriptions.api'` imports keep working
export type {
  BillingFlag,
  BillingSettings,
  ExpireSubscriptionsResult,
  GymBillingData,
  GymInvoice,
  InvoiceDetail,
  InvoicePaymentStatus,
  PaymentMethod,
  RecordPaymentPayload,
  SubscriptionItem,
  SubscriptionKPIs,
  SubscriptionPaymentItem,
  SubscriptionsResponseData,
  UpgradePreview,
};

const BASE = '/api/v1/superadmin/subscriptions';

export const subscriptionsApi = {
  /* ── Periods ── */
  getAll: async (params?: SubscriptionListParams) => (await apiClient.get<ApiResponse<SubscriptionsResponseData>>(BASE, { params })).data,

  renew: async (payload: RenewPayload) => (await apiClient.post<ApiResponse<SubscriptionItem>>(`${BASE}/renew`, payload)).data,

  /** Add 1–90 free days to a running period. */
  extend: async (id: string, payload: { days: number; reason: string }) =>
    (await apiClient.patch<ApiResponse<{ paymentStatus: string; status: string; renewalDate: string }>>(`${BASE}/${id}`, { action: 'EXTEND', ...payload })).data,

  /** Cancel a period (payments stay; gym suspended only if nothing else is running). */
  cancel: async (id: string, reason: string) => (await apiClient.patch<ApiResponse<{ suspended: boolean }>>(`${BASE}/${id}`, { action: 'CANCEL', reason })).data,

  /** Delete a period that has no payments. */
  delete: async (id: string) => (await apiClient.delete<ApiResponse<{ id: string }>>(`${BASE}/${id}`)).data,

  /** Quote a mid-period upgrade (allowed?, credit, net payable). */
  quoteUpgrade: async (gymId: string, planId: string, billingCycle: BillingCycle) =>
    (await apiClient.get<ApiResponse<UpgradePreview>>(`${BASE}/upgrade`, { params: { gymId, planId, billingCycle } })).data,

  upgrade: async (payload: UpgradePayload) => (await apiClient.post<ApiResponse<UpgradeResult>>(`${BASE}/upgrade`, payload)).data,

  /** Run the billing check now (grace → expired → suspended). */
  processExpired: async () => (await apiClient.post<ApiResponse<ExpireSubscriptionsResult>>(`${BASE}/expire`)).data,

  /* ── Invoices & payments ── */
  getInvoice: async (subscriptionId: string) => (await apiClient.get<ApiResponse<InvoiceDetail>>(`${BASE}/${subscriptionId}/payments`)).data,

  recordPayment: async (subscriptionId: string, payload: RecordPaymentPayload) =>
    (await apiClient.post<ApiResponse<{ payment: SubscriptionPaymentItem; paymentStatus: InvoicePaymentStatus; status: string }>>(`${BASE}/${subscriptionId}/payments`, payload)).data,

  voidPayment: async (paymentId: string, reason: string) =>
    (await apiClient.post<ApiResponse<{ paymentStatus: InvoicePaymentStatus }>>(`/api/v1/superadmin/payments/${paymentId}/void`, { reason })).data,

  waiveInvoice: async (subscriptionId: string, reason: string) =>
    (await apiClient.post<ApiResponse<{ paymentStatus: InvoicePaymentStatus }>>(`${BASE}/${subscriptionId}/waive`, { reason })).data,

  getGymBilling: async (gymId: string) => (await apiClient.get<ApiResponse<GymBillingData>>(`/api/v1/superadmin/gyms/${gymId}/billing`)).data,
};
