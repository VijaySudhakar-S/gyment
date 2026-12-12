'use client';

import { useCallback, useEffect, useState } from 'react';
import { myGymsApi } from '@/lib/api/gymadmin/myGyms.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import type { MyGym } from '@/types/gymSwitch';

/** Gyms on this login + switching (fresh session for the chosen gym, then a full reload into it). */
export function useMyGyms(enabled = true) {
  const [gyms, setGyms] = useState<MyGym[]>([]);
  const [switching, setSwitching] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    myGymsApi.list().then((r) => alive && setGyms(r.data ?? [])).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [enabled]);

  const open = useCallback(async (g: MyGym) => {
    if (g.current || !g.canOpen || switching) return;
    setSwitching(g.gymId);
    setError(null);
    try {
      const r = await myGymsApi.switchTo(g.gymId);
      if (!r.data) throw new Error(r.message);
      tokenStorage.setSession({ token: r.data.token, refreshToken: r.data.refreshtoken, user: r.data.user });
      try {
        sessionStorage.setItem('gyment_intro', '1');
        localStorage.removeItem('gyment_logo');
        sessionStorage.setItem('gyment_switched', r.data.user.gymName ?? g.name);
      } catch { /* ignore */ }
      const role = r.data.user.role;
      window.location.assign(role === 'TRAINER' ? '/trainer' : role === 'RECEPTIONIST' ? '/attendance' : '/dashboard');
    } catch (e) {
      setError((e as Error).message || 'Could not switch gym.');
      setSwitching(null);
    }
  }, [switching]);

  return { gyms, switching, error, open };
}
