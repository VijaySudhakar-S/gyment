/** UI-only types for the Membership Plans and Members screens. */
import type { MemberEditable, MemberListItem, MembershipPlanItem, PlanOption } from './memberships';
import type { TrainerOption } from './team';

export type PlanStatusFilter = 'all' | 'active' | 'disabled';
export type MemberStateFilter = 'all' | 'active' | 'expiring' | 'expired' | 'no_plan' | 'inactive' | 'frozen';

export interface PlanFormModalProps {
  open: boolean;
  /** null = new; `copyOf` pre-fills a duplicate */
  plan: MembershipPlanItem | null;
  copyOf?: MembershipPlanItem | null;
  onClose: () => void;
  onSaved: (p: MembershipPlanItem) => void;
}

export interface PlanCardProps {
  plan: MembershipPlanItem;
  index: number;
  canManage: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onToggle: () => void;
  onDelete: () => void;
}

export interface AddMemberModalProps {
  open: boolean;
  plans: PlanOption[];
  trainers: TrainerOption[];
  canAssignTrainer: boolean;
  onClose: () => void;
  onSaved: (r: { id: string; name: string }) => void;
  onCreatePlan?: () => void;
  /** Pre-fill (e.g. when an enquiry joins) */
  initial?: { name?: string; phone?: string; notes?: string };
}

export interface EditMemberModalProps {
  open: boolean;
  member: MemberEditable | null;
  trainers: TrainerOption[];
  canAssignTrainer?: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export interface MembersTableProps {
  items: MemberListItem[];
  onOpen: (m: MemberListItem) => void;
  onEdit: (m: MemberListItem) => void;
  onToggleActive: (m: MemberListItem) => void;
  onDelete: (m: MemberListItem) => void;
  canDelete: boolean;
}

/* ── Member profile page ── */
import type { MemberPeriod, MemberProfile } from './memberships';

export type ProfileTab = 'membership' | 'payments' | 'visits' | 'progress' | 'details' | 'history' | 'app';

export interface RenewModalProps {
  open: boolean;
  member: MemberProfile | null;
  plans: PlanOption[];
  onClose: () => void;
  onDone: () => void;
}

export interface CollectModalProps {
  open: boolean;
  memberId: string;
  period: MemberPeriod | null;
  onClose: () => void;
  onDone: () => void;
}

export interface ProfileHeaderProps {
  member: MemberProfile;
  canDelete: boolean;
  canAssignTrainer: boolean;
  /** What the gym's subscription allows on this page */
  can: { checkIn: boolean; qr: boolean; membership: boolean; payments: boolean };
  busy: string | null;
  onCheckIn: () => void;
  onUndoCheckIn: () => void;
  onRenew: () => void;
  onCollect: () => void;
  onOpen: (k: Exclude<MemberModalKey, null>) => void;
  onEndFreeze: () => void;
  onEdit: () => void;
  onToggleActive: () => void;
  onDelete: () => void;
}

export interface PeriodsListProps {
  periods: MemberPeriod[];
  onCollect?: (p: MemberPeriod) => void;
  onCancel?: (p: MemberPeriod) => void;
}

/** Runs a member action; resolves true when it succeeded (toast + reload handled by the page). */
export type RunMemberAction = (payload: import('./memberships').MemberAction) => Promise<boolean>;

export interface MemberToolModalProps {
  open: boolean;
  member: MemberProfile | null;
  onClose: () => void;
  act: RunMemberAction;
}

export type MemberModalKey = 'freeze' | 'days' | 'plan' | 'trainer' | 'health' | 'qr' | 'measure' | null;
