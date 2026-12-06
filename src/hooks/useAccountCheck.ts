'use client';

import { useEffect, useState } from 'react';
import { useDebounce } from './useDebounce';
import { staffApi } from '@/lib/api/gymadmin/staff.api';
import type { AccountCheck } from '@/types/team';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneOk = (v: string) => /^(?:\+?91|0)?[6-9]\d{9}$/.test(v.replace(/[\s-]/g, ''));

/**
 * While the Add form is open, look up whether the typed email (or mobile) already has a Gyment account.
 * Existing account → no password needed; it is linked instead.
 */
export function useAccountCheck(email: string, phone: string, enabled: boolean) {
  const e = useDebounce(email.trim().toLowerCase(), 450);
  const p = useDebounce(phone.trim(), 450);
  const key = enabled && (EMAIL_RE.test(e) || phoneOk(p)) ? `${e}|${p}` : '';
  const [result, setResult] = useState<{ key: string; data: AccountCheck | null }>({ key: '', data: null });

  useEffect(() => {
    if (!key) return;
    let alive = true;
    staffApi
      .checkAccount({ ...(EMAIL_RE.test(e) ? { email: e } : {}), ...(phoneOk(p) ? { phone: p } : {}) })
      .then((r) => alive && setResult({ key, data: r.status && r.data ? r.data : null }))
      .catch(() => alive && setResult({ key, data: null }));
    return () => {
      alive = false;
    };
    // e/p are encoded in key
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return { checking: !!key && result.key !== key, account: key && result.key === key ? result.data : null };
}
