import { apiClient } from '@/lib/api/axiosClient';
import { ApiResponse } from '@/types/api';

export type GymBillingState = 'OK' | 'DUE_SOON' | 'PAYMENT_DUE' | 'GRACE' | 'EXPIRED';

export interface GymBillingStatus {
  isOwner: boolean;
  state: GymBillingState;
  planName: string | null;
  subscriptionStatus: string;
  isTrial: boolean;
  renewalDate: string | null;
  deadline: string | null;
  daysLeft: number | null;
  amountDue: number | null;
  invoiceNo: string | null;
  payTo: { upiId: string | null; payeeName: string | null; bankDetails: string | null } | null;
}

export const billingApi = {
  getStatus: async (): Promise<ApiResponse<GymBillingStatus>> => {
    const res = await apiClient.get<ApiResponse<GymBillingStatus>>('/api/v1/gymadmin/billing');
    return res.data;
  },
};
