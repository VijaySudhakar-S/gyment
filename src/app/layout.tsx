import type { Metadata, Viewport } from 'next';
import { PwaSetup } from '@/components/pwa/PwaSetup';
import Script from 'next/script';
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

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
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
        <Script
          id="gyment-theme-mode"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var saved = localStorage.getItem('gyment_theme_mode');
                  if (saved === 'dark') {
                    document.documentElement.classList.add('dark');
                    document.documentElement.setAttribute('data-theme', 'dark');
                    document.documentElement.style.colorScheme = 'dark';
                  } else {
                    document.documentElement.classList.remove('dark');
                    document.documentElement.setAttribute('data-theme', 'light');
                    document.documentElement.style.colorScheme = 'light';
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="min-h-screen bg-gyment-bg text-gyment-text antialiased transition-colors duration-150">
        <ThemeProvider>
          <AntdProvider>
            <SuperAdminProvider>{children}</SuperAdminProvider>
            <PwaSetup />
          </AntdProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

