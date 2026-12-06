'use client';

import { gymSettingsApi } from '@/lib/api/gymadmin/gymSettings.api';

/** Gym logo kept in localStorage so the welcome screen and sidebar show it instantly. */
const KEY = 'gyment_logo';

export const cachedLogo = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

export const setCachedLogo = (logo: string | null) => {
  try {
    if (logo) localStorage.setItem(KEY, logo);
    else localStorage.removeItem(KEY);
  } catch {}
};

let pending: Promise<string | null> | null = null;

/** Fetch the logo once (e.g. right after login) and cache it. */
export function loadLogo(): Promise<string | null> {
  pending ??= gymSettingsApi
    .branding()
    .then((r) => {
      const l = r.data?.logo ?? null;
      setCachedLogo(l);
      return l;
    })
    .catch(() => cachedLogo())
    .finally(() => {
      setTimeout(() => (pending = null), 0);
    });
  return pending;
}
