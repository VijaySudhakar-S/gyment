import type { ReactNode } from 'react';
import type { FabItem } from '@/components/layout/MobileFab';

export interface TopbarProps {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}

export interface ProfileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

export interface NotificationPanelProps {
  isOpen: boolean;
  onClose: () => void;
}


export interface GymAdminTopbarProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  /** Floating button(s) on phones */
  fab?: FabItem[];
}

/** GET /gymadmin/notifications — one bell item. */
export interface GymNotice {
  id: string;
  type: string;
  memberId: string;
  href?: string;
  title: string;
  description: string;
  at: string;
}
