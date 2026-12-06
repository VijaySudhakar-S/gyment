/** UI-only types for the gym-admin Team pages. */
import type React from 'react';
import type { StaffMember, TrainerItem } from './team';
import type { FormErrors, FilterOption, ListToolbarProps, ListPaginationProps, RowAction, ConfirmDialogProps } from './listUi';
export type { FormErrors, FilterOption, ListToolbarProps, ListPaginationProps, RowAction, ConfirmDialogProps };


export interface StaffFormModalProps {
  open: boolean;
  /** null = add */
  member: StaffMember | null;
  onClose: () => void;
  onSaved: (m: StaffMember) => void;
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

