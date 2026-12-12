'use client';

import { useEffect, useState } from 'react';
import { billingApi, type GymBillingStatus } from '@/lib/api/gymadmin/billing.api';

// one request per page load, shared by the banner and the top-bar trial chip
let cache: Promise<GymBillingStatus | null> | null = null;

export function useGymBilling() {
  const [status, setStatus] = useState<GymBillingStatus | null>(null);
  useEffect(() => {
    let alive = true;
    cache ??= billingApi.getStatus().then((r) => (r.status && r.data ? r.data : null)).catch(() => null);
    cache.then((s) => alive && setStatus(s));
    return () => {
      alive = false;
    };
  }, []);
  return status;
}
