export interface ReceiptData {
  gym: { name: string; address: string; phone: string; email: string; upiId: string; paymentNote: string; logo: string | null };
  number: string;
  paidAt: string;
  amount: number;
  method: string;
  reference: string | null;
  note: string | null;
  member: { id: string; name: string; code: string; phone: string };
  plan: { name: string; startDate: string; endDate: string; total: number; paid: number; balance: number } | null;
  receivedBy: string | null;
}
