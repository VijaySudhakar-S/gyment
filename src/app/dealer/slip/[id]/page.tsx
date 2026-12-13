'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { PayoutSlipView } from '@/components/dealer/PayoutSlipView';
import { dealerApi, dealerSession } from '@/lib/api/dealer/dealer.api';
import type { DealerPayoutSlip } from '@/types/dealer';

/** Partner: one payout statement to view / print / save as PDF. */
export default function DealerSlipPage() {
  const id = useParams<{ id: string }>()?.id ?? '';
  const [s, setS] = useState<DealerPayoutSlip | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (!dealerSession.token()) {
      window.location.replace('/dealer/login');
      return;
    }
    dealerApi.payoutSlip(id).then(setS).catch((e) => setError((e as Error).message));
  }, [id]);
  if (error) return <p className="m-0 p-10 text-center text-[14px] text-red-600">{error}</p>;
  if (!s) return <p className="m-0 p-10 text-center text-[14px] text-gyment-muted">Loading statement…</p>;
  return <PayoutSlipView s={s} backHref="/dealer/earnings" />;
}
