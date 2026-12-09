import type { ElementType } from 'react';
import { Building2, Dumbbell, Droplets, Megaphone, MoreHorizontal, Package, Users, Wifi, Wrench, Zap } from 'lucide-react';

export const CATEGORY_ICON: Record<string, ElementType> = {
  Rent: Building2,
  Salaries: Users,
  Electricity: Zap,
  Equipment: Dumbbell,
  Maintenance: Wrench,
  Water: Droplets,
  Internet: Wifi,
  Marketing: Megaphone,
  Supplies: Package,
  Other: MoreHorizontal,
};

export const CATEGORY_COLOR: Record<string, string> = {
  Rent: '#1f8954',
  Salaries: '#0ea5e9',
  Electricity: '#f59e0b',
  Equipment: '#8b5cf6',
  Maintenance: '#ef4444',
  Water: '#06b6d4',
  Internet: '#6366f1',
  Marketing: '#ec4899',
  Supplies: '#84cc16',
  Other: '#94a3b8',
};
