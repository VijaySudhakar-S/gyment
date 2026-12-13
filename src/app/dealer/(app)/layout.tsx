import type { Metadata } from 'next';
import { DealerShell } from '@/components/dealer/DealerShell';

export const metadata: Metadata = { title: 'Gyment Partner' };

export default function DealerAppLayout({ children }: { children: React.ReactNode }) {
  return <DealerShell>{children}</DealerShell>;
}
