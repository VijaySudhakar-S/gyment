'use client';

import { useEffect, useState } from 'react';
import { gymSettingsApi } from '@/lib/api/gymadmin/gymSettings.api';

/** The gym's UPI ID and payment note (from Settings), fetched once per page load and shared. */
let cache: Promise<{ upiId: string; paymentNote: string }> | null = null;

export function useGymPayInfo() {
  const [info, setInfo] = useState({ upiId: '', paymentNote: '' });
  useEffect(() => {
    cache ??= gymSettingsApi
      .profile()
      .then((r) => ({ upiId: r.data?.upiId ?? '', paymentNote: r.data?.paymentNote ?? '' }))
      .catch(() => ({ upiId: '', paymentNote: '' }));
    let alive = true;
    cache.then((x) => alive && setInfo(x));
    return () => {
      alive = false;
    };
  }, []);
  return info;
}

/** Call after saving the gym profile so the next read is fresh. */
export const resetGymPayInfo = () => {
  cache = null;
};
