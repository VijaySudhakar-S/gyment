import type { AnalyticsLevel } from '@/constants/planFeatures';

/** 'none' = the gym has no GYMENT plan yet. */
export type GymentPlanTier = 'none' | 'starter' | 'growth' | 'pro';

export type GymMemberStatus = 'Active' | 'Expiring Soon' | 'Expired' | 'Inactive';

export type GymMemberPaymentStatus = 'Paid' | 'Overdue' | 'Pending';

export type PaymentMethod = 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';

export type AttendanceCheckinMethod = 'name' | 'phone' | 'qr';


/** Feature keys from the plan registry (see constants/planFeatures) */
export type GymFeatureName = import('@/constants/planFeatures').FeatureKey;

export interface GymentPlanConfig {
  id: GymentPlanTier;
  name: string;
  price: number;
  yearlyPrice: number;
  memberLimitText: string;
  staffLimit: number;
  staffLimitText: string;
  branchesText: string;
  features: GymFeatureName[];
}

export interface GymMember {
  id: string | number;
  name: string;
  phone: string;
  email: string;
  plan: string;
  planId?: string;
  start: string;
  expiry: string;
  status: GymMemberStatus;
  daysRemaining: number;
  payment: GymMemberPaymentStatus;
  trainer: string;
  trainerId?: string | number;
  joinDate: string;
  visits: number;
  monthVisits: number;
  notes?: string;
  gender?: 'Male' | 'Female' | 'Other';
  dateOfBirth?: string;
  address?: string;
  memberCode?: string;
  paidAmount?: number;
  balanceAmount?: number;
  totalAmount?: number;
  dueStatus?: 'Overdue' | 'Installment';
  daysOverdue?: number;
  membershipHistory?: MemberSubscriptionHistory[];
}

export interface MemberSubscriptionHistory {
  id: string;
  planId?: string;
  planName: string;
  startDate: string;
  endDate: string;
  rawStartDate?: string;
  rawEndDate?: string;
  price: number;
  totalAmount?: number;
  paidAmount?: number;
  balanceAmount?: number;
  status: string;
  paymentStatus?: 'Paid' | 'Pending' | 'Overdue';
  paymentMethod?: string;
  isCurrent?: boolean;
}

export interface CreateMemberDto {
  name: string;
  phone: string;
  email?: string;
  dateOfBirth?: string;
  gender?: string;
  joinDate?: string;
  plan: string;
  startDate?: string;
  trainer?: string;
  address?: string;
  notes?: string;
  avatar?: File | null;
  paymentStatus?: 'Paid' | 'Pending';
  paymentMethod?: 'Cash' | 'UPI' | 'Card' | 'Bank Transfer';
  paidAmount?: number;
}

export interface GymMembershipPlan {
  id: string | number;
  name: string;
  price: number;
  duration: string;
  durationDays?: number;
  desc: string;
  status: 'Active' | 'Disabled';
  features?: string[];
  activeMembers?: number;
  admissionFee?: number;
}

export interface CreateMembershipPlanDto {
  name: string;
  price: number;
  durationDays: number;
  desc?: string;
  status: 'Active' | 'Disabled';
  features?: string[];
}

export interface GymAttendanceRecord {
  id: string | number;
  memberId?: string | number;
  memberName: string;
  phone?: string;
  avatar?: string | null;
  checkInTime: string;
  checkInDate?: string;
  plan: string;
  status: string;
  method?: AttendanceCheckinMethod;
}

export interface CheckInMemberDto {
  memberId?: string | number;
  memberName?: string;
  phoneOrId?: string;
  qrToken?: string;
  method: AttendanceCheckinMethod;
}

export interface GymPaymentRecord {
  id: string | number;
  memberId?: string | number;
  memberName: string;
  plan: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  status: 'Paid' | 'Pending' | 'Overdue';
  notes?: string;
}

export interface RecordPaymentDto {
  memberName: string;
  memberId?: string | number;
  plan: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  notes?: string;
}

export interface GymBranch {
  id: string;
  name: string;
  isMain?: boolean;
}

export interface GymAdminDashboardStats {
  totalMembers: number;
  activeMembers: number;
  expiringSoon: number;
  expired: number;
  todayAttendance: number;
  todayRevenue: number;
  monthlyRevenue: number;
  newMembers30d: number;
  totalMembersDelta?: string;
  activeMembersDelta?: string;
  expiringSoonDelta?: string;
  expiredDelta?: string;
  attendanceDelta?: string;
  todayRevenueDelta?: string;
  monthlyRevenueDelta?: string;
  newMembersDelta?: string;
}

export interface GymRevenuePoint {
  label: string;
  amount: number;
}

export interface GymAttendancePoint {
  label: string;
  visits: number;
}

export interface GymGrowthPoint {
  month: string;
  count: number;
}

export interface GymBranchReport {
  branchId: string;
  branchName: string;
  members: number;
  revenue: number;
  attendance: number;
}

export interface GymProfileSettings {
  gymName: string;
  phone: string;
  email: string;
  workingHours: string;
  address: string;
  ownerName: string;
  logoUrl?: string;
  planTier?: GymentPlanTier;
  planName?: string;
  gstNumber?: string;
  invoicePrefix?: string;
  invoiceFooter?: string;
}

export interface GymMembershipSettings {
  defaultDuration: string;
  expiryReminderDays: number;
  gracePeriodDays: number;
  checkinMethod?: 'ANY' | 'QR_ONLY';
  allowDuplicateDailyCheckin?: boolean;
}

export interface GymBrandingSettings {
  logoUrl?: string;
  brandName: string;
  accentColor: string;
  customBrandingEnabled: boolean;
}

export interface GymSubscriptionInfo {
  planTier: GymentPlanTier;
  planName: string;
  billingCycle: 'Monthly' | 'Yearly';
  price: number;
  yearlyPrice: number;
  renewalDate: string;
  membersText: string;
  staffLimit: number;
  staffLimitText: string;
  branchesText: string;
}

export interface GymNotificationItem {
  id: string | number;
  type: 'EXPIRY' | 'PAYMENT' | 'MEMBER' | 'SYSTEM';
  title: string;
  description: string;
  timeAgo: string;
  read?: boolean;
}

export interface GymAdminOverviewResponse {
  stats: GymAdminDashboardStats;
  revenueTrend: GymRevenuePoint[];
  attendanceTrend: GymAttendancePoint[];
  growthTrend: GymGrowthPoint[];
  expiringMembers: GymMember[];
  recentPayments: GymPaymentRecord[];
  subscription: GymSubscriptionInfo | null;
}

/* Team (staff + trainers) types live in ./team — aliases kept for older imports. */
import type { CreateStaffPayload, CreateTrainerPayload, StaffMember, StaffRoleKey, TrainerOption, UpdateTrainerPayload } from './team';
export type GymTrainer = TrainerOption;
export type CreateTrainerDto = CreateTrainerPayload;
export type UpdateTrainerDto = UpdateTrainerPayload;
export type GymStaff = StaffMember;
export type CreateStaffDto = CreateStaffPayload;
export type StaffRole = StaffRoleKey;

/** GET /gymadmin/subscription — the gym's GYMENT plan + plans it can switch to. */
export interface GymPlanSubscription {
  planId: string;
  planTier: GymentPlanTier;
  planName: string;
  billingCycle: '' | 'Monthly' | 'Yearly';
  price: number;
  yearlyPrice: number;
  renewalDate: string;
  membersText: string;
  staffLimit: number;
  staffLimitText: string;
  status: string;
  enabledFeatures: Record<string, boolean>;
  analyticsLevel: AnalyticsLevel;
  limits: Record<string, string>;
}
export interface GymAvailablePlan {
  id: string;
  name: string;
  description: string | null;
  monthlyPrice: number;
  yearlyPrice: number;
  features: Record<string, boolean>;
  analyticsLevel: AnalyticsLevel;
  limits: Record<string, string>;
  memberLimitText: string;
  staffLimit: number;
  staffLimitText: string;
}
export interface GymSubscriptionResponse {
  gymName: string | null;
  subscription: GymPlanSubscription;
  availablePlans: GymAvailablePlan[];
}
