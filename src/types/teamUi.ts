/** UI-only types for the gym-admin Team pages. */
import type React from 'react';
import type { StaffMember, StaffRoleKey, TrainerItem } from './team';
import type { FormErrors, FilterOption, ListToolbarProps, ListPaginationProps, RowAction, ConfirmDialogProps } from './listUi';
export type { FormErrors, FilterOption, ListToolbarProps, ListPaginationProps, RowAction, ConfirmDialogProps };


export interface StaffFormModalProps {
  open: boolean;
  /** null = add */
  member: StaffMember | null;
  onClose: () => void;
  onSaved: (m: StaffMember) => void;
  /** role picked on the Team page's "Add to team" sheet */
  defaultRole?: StaffRoleKey;
}

export interface TrainerFormModalProps {
  open: boolean;
  trainer: TrainerItem | null;
  onClose: () => void;
  onSaved: (t: TrainerItem) => void;
}

export interface PasswordResetModalProps {
  open: boolean;
  personName: string;
  onClose: () => void;
  onSubmit: (password: string, confirmPassword: string) => Promise<void>;
}

export interface StaffTableProps {
  items: StaffMember[];
  onEdit: (m: StaffMember) => void;
  onToggle: (m: StaffMember) => void;
  onReset: (m: StaffMember) => void;
  onRemove: (m: StaffMember) => void;
  /** admins: turn "also works as a trainer" on/off (shown when the plan has trainers) */
  onCoach?: (m: StaffMember) => void;
}

export interface TrainerTableProps {
  items: TrainerItem[];
  onEdit: (t: TrainerItem) => void;
  onReset: (t: TrainerItem) => void;
  onRemove: (t: TrainerItem) => void;
}
