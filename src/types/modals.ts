/**
 * Props for super-admin modals, drawers and panels.
 * (UI-only view types live in superAdminUi.ts; API shapes in the domain files.)
 */
import type { PlanData } from './plan';
import type { UserItem } from './user';
import type { GymData } from './gym';

export interface PlanFormModalProps {
  open: boolean;
  onClose: (didSave?: boolean) => void;
  planToEdit?: PlanData | null;
  onSuccess?: () => void;
}

export interface FeatureEditorModalProps {
  open: boolean;
  onClose: () => void;
  editingPlanKey: string | null;
  onSuccess?: () => void;
}


export interface AddUserModalProps {
  open: boolean;
  onClose: () => void;
  userToEdit?: UserItem | null;
  onSuccess?: () => void;
}

export interface AddGymModalProps {
  open: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export interface ExtendModalProps {
  sub: { id: string; gymName: string; renewalDate: string; status: string } | null;
  onClose: () => void;
  onDone: () => void;
}

export interface GymBillingPanelProps {
  gymId: string;
  gymName: string;
  /** Bump to force a reload after changes made elsewhere on the page */
  refreshKey?: number;
  onRenew: () => void;
  /** The page already has a Renew button — don't show a second one here */
  hideRenew?: boolean;
  /** Called after any billing change (so the page header can refresh) */
  onChanged?: () => void;
}

export interface InvoiceModalProps {
  open: boolean;
  onClose: () => void;
  subscriptionId: string | null;
  /** Called after any change (payment, void, waive) so the page can refresh */
  onChanged?: () => void;
}

export interface ReasonModalProps {
  open: boolean;
  onClose: () => void;
  kind: 'void' | 'waive' | 'cancel';
  title: string;
  subtitle?: string;
  /** What will change, shown above the reason box */
  summary?: React.ReactNode;
  onConfirm: (reason: string) => Promise<void>;
}

export interface PayableInvoice {
  id: string; // subscription (period) id
  gymName: string;
  planName: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  invoiceNo?: string | null;
  price: number;
  amountPaid?: number;
  amountDue?: number;
  startDate: string;
  renewalDate: string;
}

export interface RecordPaymentModalProps {
  open: boolean;
  onClose: () => void;
  invoice: PayableInvoice | null;
  onSuccess?: () => void;
}

export type PaymentFormErrors = Partial<Record<'amount' | 'reference' | 'paidAt', string>>;

export interface EditGymModalProps {
  open: boolean;
  onClose: () => void;
  gym: GymData | null;
  onSuccess?: () => void;
}

export type EditGymForm = {
  name: string;
  location: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  ownerName: string;
  contactPhone: string;
  contactEmail: string;
};

export interface RenewGymSubscriptionModalProps {
  open: boolean;
  onClose: () => void;
  gymId: string | null;
  gymName?: string;
  currentSub?: {
    planId: string;
    planName: string;
    billingCycle: 'MONTHLY' | 'YEARLY';
    renewalDate: string | Date;
    price: number;
    status?: string;
    startDate?: string | Date;
  } | null;
  onSuccess: () => void;
  /** Open straight into "Upgrade now" (only offered while the current period is active) */
  initialMode?: 'RENEW' | 'UPGRADE';
}

export interface CreatedUserInfo {
  name: string;
  email: string;
  generatedPassword: string | null;
  usedCustomPassword: boolean;
  linkedToExistingAccount: boolean;
  isSuperAdmin: boolean;
}
