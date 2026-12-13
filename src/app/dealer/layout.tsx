import type { Metadata } from 'next';

/** The partner app installs on its own (home-screen icon opens /dealer, not the gym app). */
export const metadata: Metadata = {
  title: 'Gyment Partner',
  manifest: '/dealer.webmanifest',
  appleWebApp: { capable: true, title: 'Gyment Partner', statusBarStyle: 'default' },
};

export default function DealerLayout({ children }: { children: React.ReactNode }) {
  return children;
}
