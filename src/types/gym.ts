export type PlanType = 'Starter' | 'Growth' | 'Pro';

export type GymStatus = 'Active' | 'Trial' | 'Suspended' | 'Cancelled';

export type SubscriptionStatus = 'Active' | 'Trial' | 'Past Due' | 'Suspended' | 'Cancelled';

export type BillingCycle = 'Monthly' | 'Yearly';

export interface Gym {
  id: number;
  name: string;
  owner: string;
  email: string;
  phone: string;
  plan: PlanType;
  members: number;
  staff: number;
  branches: number;
  subStatus: SubscriptionStatus;
  gymStatus: GymStatus;
  joined: string;
  cycle: BillingCycle;
  amount: number;
  start: string;
  nextBilling: string;
  created: string;
  lastLogin: string;
  activeMembers: number;
  trainers: number;
}

export interface CreateGymRequest {
  name: string;
  location?: string;
  address?: string;
  city?: string;
  state?: string;
  pincode?: string;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  planId: string;
  billingCycle?: 'MONTHLY' | 'YEARLY';
  /** TRIAL = free for trialDays; otherwise a paid period with a pending invoice */
  status?: 'ACTIVE' | 'TRIAL';
  trialDays?: number;
  /** Custom invoice amount (paid only) */
  price?: number;
  password?: string;
  /** Payment received at signup (paid only) */
  payment?: { amount: number; method: string; reference?: string; paidAt?: string; note?: string };
}

export interface GymBillingSummary {
  flag: 'PAID' | 'WAIVED' | 'PENDING' | 'PARTIAL' | 'OVERDUE' | 'DUE_SOON' | 'FREE' | 'NOT_BILLED' | null;
  amountDue: number;
  subscriptionId: string | null;
  inGrace: boolean;
  trialEndsOn: string | null;
}

export type GymStatusCounts = Record<'ALL' | 'ACTIVE' | 'TRIAL' | 'GRACE' | 'SUSPENDED' | 'INACTIVE', number>;

export interface CheckAccountResult {
  exists: boolean;
  canLink: boolean;
  account: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    status: string;
    gymCount: number;
    gyms: { gymId: string; gymName: string; gymCode: string; location: string; status: string; role: string }[];
  } | null;
  conflict: { email: string; name: string } | null;
}

export interface UpdateGymRequest {
  name?: string;
  location?: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  ownerName?: string | null;
  ownerPhone?: string | null;
}

export interface GymSubscriptionData {
  id: string;
  planId: string;
  planName: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  status: 'ACTIVE' | 'TRIAL' | 'PAST_DUE' | 'CANCELLED' | 'EXPIRED';
  price: number;
  /** The plan's regular price for this cycle (price can be lower: discount or upgrade credit) */
  listPrice?: number;
  startDate: string | Date;
  renewalDate: string | Date;
}

export interface PrimaryAdminData {
  id: string;
  name: string;
  email: string;
  phone: string | null;
}

export interface GymCreateResponse extends GymData {
  generatedPassword: string | null;
  linkedToExistingAccount: boolean;
  existingAccountEmail: string | null;
  totalGymsForAdmin: number;
  invoice: { subscriptionId: string; invoiceNo: string | null; price: number; trialEndsOn: string | null };
  receipt: { receiptNo: string; amount: number; paymentStatus: string } | null;
  paymentWarning: string | null;
}

export interface GymData {
  id: string;
  /** created by the owner from the website (landing page → Sign up) */
  selfSignup?: boolean;
  code: string;
  schemaName: string;
  name: string;
  location: string;
  address: string | null;
  city: string | null;
  state: string | null;
  country: string | null;
  pincode: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  ownerName: string | null;
  ownerPhone: string | null;
  status: string;
  activeSubscription?: GymSubscriptionData | null;
  primaryAdmin?: PrimaryAdminData | null;
  /** Present on the list endpoint */
  billing?: GymBillingSummary;
  createdAt: string | Date;
  updatedAt: string | Date;
}

// Aliases for backend parity
export type GymResponseDTO = GymData;
export type CreateGymDTO = CreateGymRequest;
export type UpdateGymDTO = UpdateGymRequest;
export type GymSubscriptionDTO = GymSubscriptionData;
export type PrimaryAdminDTO = PrimaryAdminData;

export interface CreateGymClean {
  name: string;
  location: string;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  planId: string;
  cycle: 'MONTHLY' | 'YEARLY';
  mode: 'TRIAL' | 'PAID';
  trialDays: number;
  /** Custom invoice amount (paid mode); null = plan list price */
  price: number | null;
  password: string | null;
}

export interface UpdateGymClean {
  name?: string;
  location?: string;
  address?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  ownerName?: string | null;
  ownerPhone?: string | null;
  contactPhone?: string | null;
  contactEmail?: string | null;
}

export interface GymListParams {
  search?: string;
  status?: string;
  planId?: string;
  payment?: string;
}

export interface OwnerLogin {
  userId: string;
  name: string;
  email: string;
  /** for "Send on WhatsApp" */
  phone: string | null;
  status: string;
  gyms: string[];
}
