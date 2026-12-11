import type { ReactNode } from 'react';
import type { FabItem } from '@/components/layout/MobileFab';

export interface TopbarProps {
  title: ReactNode;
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
  title?: ReactNode;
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
  title: ReactNode;
  description: string;
  at: string;
}
