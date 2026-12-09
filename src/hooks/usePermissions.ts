'use client';

import { useEffect, useState } from 'react';
import { apiClient } from '@/lib/api/axiosClient';
import type { PermissionKey, StaffPermissions } from '@/constants/staffPermissions';
import type { ApiResponse } from '@/types/api';
import { useGymRole } from '@/hooks/useGymRole';

export interface MyPermissions {
  role: string;
  can: Record<PermissionKey, boolean>;
  discountMax: number | null;
  staff: StaffPermissions | null;
}

let cache: { at: number; p: Promise<MyPermissions | null> } | null = null;
const subs = new Set<(p: MyPermissions | null) => void>();

function load(force = false) {
  if (!cache || force || Date.now() - cache.at > 60_000) {
    const p = apiClient
      .get<ApiResponse<MyPermissions>>('/api/v1/gymadmin/settings/permissions')
      .then((r) => r.data.data ?? null)
      .catch(() => null);
    cache = { at: Date.now(), p };
    p.then((x) => subs.forEach((s) => s(x)));
  }
  return cache.p;
}

/** Call after the owner saves new permissions so every screen updates. */
export const refreshPermissions = () => load(true);

/**
 * What the logged-in staff member may do. While loading, `ready` is false and `can()` returns false,
 * so restricted buttons never flash on screen.
 */
export function usePermissions() {
  const [p, setP] = useState<MyPermissions | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let alive = true;
    const set = (x: MyPermissions | null) => {
      if (!alive) return;
      setP(x);
      setReady(true);
    };
    subs.add(set);
    load().then(set);
    const t = setInterval(() => load(), 60_000);
    return () => {
      alive = false;
      subs.delete(set);
      clearInterval(t);
    };
  }, []);
  // the owner can always do everything, even if the permissions call is slow or failed
  const { role: tokenRole } = useGymRole();
  // only hide things when we KNOW this login is front desk / trainer; the server still enforces every rule
  const staffRole = (r: string | null | undefined) => r === 'RECEPTIONIST' || r === 'TRAINER';
  const owner = p ? !staffRole(p.role) : !staffRole(tokenRole);
  return {
    ready: ready || owner,
    role: p?.role ?? tokenRole ?? null,
    isOwner: owner,
    can: (k: PermissionKey) => owner || !!p?.can[k],
    discountMax: p?.discountMax ?? null,
    staff: p?.staff ?? null,
  };
}
