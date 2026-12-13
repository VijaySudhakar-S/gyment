'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { PayoutSlipView } from '@/components/dealer/PayoutSlipView';
import { dealersApi } from '@/lib/api/superadmin/dealers.api';
import type { DealerPayoutSlip } from '@/types/dealer';

/** Super admin: a partner's payout statement (opened from the partner page). */
export default function AdminSlipPage() {
  const id = useParams<{ id: string }>()?.id ?? '';
  const [s, setS] = useState<DealerPayoutSlip | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    dealersApi
      .payoutSlip(id)
      .then((r) => (r.data ? setS(r.data) : setError('Payout not found.')))
      .catch((e) => setError((e as Error).message));
  }, [id]);
  if (error) return <p className="m-0 p-10 text-center text-[14px] text-red-600">{error}</p>;
  if (!s) return <p className="m-0 p-10 text-center text-[14px] text-gyment-muted">Loading statement…</p>;
  return <PayoutSlipView s={s} />;
}
