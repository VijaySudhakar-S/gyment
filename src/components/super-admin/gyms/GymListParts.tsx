'use client';

import { fmtDate } from '@/components/super-admin/billing/BillingKit';
import { initials } from '@/lib/formatters';
import { GymData } from '@/lib/api/superadmin/gyms.api';

export function Avatar({ name }: { name: string }) {
  return (
    <span className="w-10 h-10 shrink-0 rounded-[13px] bg-[linear-gradient(135deg,rgba(53,196,119,0.18),rgba(31,137,84,0.22))] text-primary-dark dark:text-primary flex items-center justify-center font-bold text-[12.5px]">
      {initials(name)}
    </span>
  );
}

/** Small "Trial · ends 19 Dec" / "Grace" line under the plan. */
export function PlanLine({ g }: { g: GymData }) {
  const s = g.activeSubscription;
  if (!s) return <span className="text-[12px] text-gyment-muted">No plan</span>;
  const ends = fmtDate(s.renewalDate);
  const note =
    s.status === 'TRIAL' ? `Trial · ends ${ends}` : s.status === 'PAST_DUE' ? 'Grace period' : s.status === 'EXPIRED' ? `Expired ${ends}` : `Renews ${ends}`;
  return (
    <span className={`text-[12px] ${s.status === 'PAST_DUE' || s.status === 'EXPIRED' ? 'text-danger' : 'text-gyment-muted'}`}>
      {s.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'} · {note}
    </span>
  );
}
