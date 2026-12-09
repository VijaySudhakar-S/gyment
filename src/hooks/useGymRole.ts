'use client';

import { useSyncExternalStore } from 'react';
import { tokenStorage } from '@/lib/auth/tokenStorage';

const subscribe = (cb: () => void) => {
  window.addEventListener('storage', cb);
  return () => window.removeEventListener('storage', cb);
};
const read = () => tokenStorage.getUser<{ role?: string }>()?.role ?? null;

/** Signed-in gym user's role. `isAdmin` hides owner-only actions (the API enforces them too). */
export function useGymRole() {
  const role = useSyncExternalStore(subscribe, read, () => null);
  return { role, isAdmin: role !== 'RECEPTIONIST' && role !== 'TRAINER' };
}
