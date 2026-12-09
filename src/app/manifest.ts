import type { MetadataRoute } from 'next';

/** Lets owners "Add to home screen" — Gyment opens full screen like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'GYMENT — Gym Manager',
    short_name: 'GYMENT',
    description: 'Run your gym from your phone: members, check-ins, payments and reminders.',
    start_url: '/gym-admin',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#f4faf6',
    theme_color: '#1f8954',
    categories: ['business', 'productivity', 'health'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Check in a member', url: '/gym-admin/attendance', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Record payment', url: '/gym-admin/payments?record=1', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Add member', url: '/gym-admin/members?add=1', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  };
}
