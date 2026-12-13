import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import { isLightOnly } from '@/lib/theme/lightOnly';
import { PwaSetup } from '@/components/pwa/PwaSetup';
import './globals.css';
import { ThemeProvider } from '@/context/ThemeContext';
import { AntdProvider } from '../providers/AntdProvider';
import { SuperAdminProvider } from '@/context/SuperAdminContext';

export const metadata: Metadata = {
  title: {
    default: 'GYMENT',
    template: 'GYMENT — %s',
  },
  description: 'GYMENT — Gym Management Platform',
  applicationName: 'GYMENT',
  appleWebApp: { capable: true, title: 'GYMENT', statusBarStyle: 'default' },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/apple-touch-icon.png' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#1f8954' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1a12' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // theme comes from a cookie so the server sends the right colours (no flash, no inline script)
  const path = (await headers()).get('x-pathname');
  const dark = (await cookies()).get('gyment_theme_mode')?.value === 'dark' && !isLightOnly(path);
  return (
    <html lang="en" suppressHydrationWarning className={dark ? 'dark' : undefined} data-theme={dark ? 'dark' : 'light'} style={{ colorScheme: dark ? 'dark' : 'light' }}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-gyment-bg text-gyment-text antialiased transition-colors duration-150">
        <ThemeProvider initialTheme={dark ? 'dark' : 'light'}>
          <AntdProvider>
            <SuperAdminProvider>{children}</SuperAdminProvider>
            <PwaSetup />
          </AntdProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

