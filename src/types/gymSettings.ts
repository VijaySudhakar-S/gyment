/** Gym-admin Settings page. */
export interface GymProfileData {
  gymName: string;
  ownerName: string;
  phone: string;
  email: string;
  address: string;
  openTime: string; // HH:mm
  closeTime: string; // HH:mm
  /** closed every week on these days (0 = Sunday) */
  weeklyOff: number[];
  holidays: { date: string; name: string }[];
  upiId: string;
  paymentNote: string;
}

export interface BrandingData {
  logo: string | null; // data URL
  accent: string; // #rrggbb
}

export interface AccountData {
  name: string;
  email: string;
  phone: string;
  role: string;
}

export interface GymRules {
  /** Remind members this many days before their plan ends */
  reminderDays: number;
  /** Members may still check in this many days after the plan ends */
  graceDays: number;
  /** Block check-in while money is due */
  blockWithDues: boolean;
  /** Mark "Not coming" after this many days without a visit */
  awayDays: number;
}

export interface UsageRow {
  key: string;
  label: string;
  used: number;
  max: number | null;
}

export interface GymBill {
  id: string;
  invoiceNo: string | null;
  planName: string;
  period: string;
  amount: number;
  paid: number;
  status: 'PENDING' | 'PARTIAL' | 'PAID' | 'WAIVED';
  dueDate: string | null;
}

export interface SubscriptionInfo {
  planName: string;
  status: string;
  price: number;
  cycle: string;
  renewalDate: string | null;
  analytics: string;
  features: { key: string; label: string; on: boolean }[];
  usage: UsageRow[];
  bills: GymBill[];
}
