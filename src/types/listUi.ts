/** UI types for gym-admin list screens (toolbar, pagination, row actions, dialogs, forms). */
import type React from 'react';

export type FormErrors<K extends string = string> = Partial<Record<K, string>>;

export interface FilterOption<V extends string> {
  value: V;
  label: string;
  count?: number;
}

export interface ListToolbarProps<V extends string> {
  search: string;
  onSearch: (v: string) => void;
  placeholder: string;
  filter: V;
  onFilter: (v: V) => void;
  filters: FilterOption<V>[];
  right?: React.ReactNode;
  id: string;
}

export interface ListPaginationProps {
  page: number;
  pageSize: number;
  total: number;
  noun: string;
  onChange: (page: number, pageSize: number) => void;
}

export interface RowAction {
  key: string;
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  /** Why it's disabled (tooltip) */
  reason?: string;
  onClick: () => void;
}

export interface ConfirmDialogProps {
  open: boolean;
  title: string;
  body: React.ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}
