'use client';

import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import React, { useState } from 'react';
import Link from 'next/link';
import { Badge, Empty } from '@/components/super-admin/analytics/AnalyticsKit';
import { fmtDate, fmtMoney } from '@/lib/formatters';
import { waLink } from '@/lib/share/memberMessages';
import type { CollectItem, DueRow } from '@/types/paymentsPage';

const first = (n: string) => n.split(' ')[0];

function message(c: CollectItem, gym: string) {
  if (c.kind === 'owes') return `Hi ${first(c.memberName)}, this is ${gym}. ${fmtMoney(c.amount)} is pending on your ${c.plan} membership. You can pay at the front desk or by UPI. Thank you!`;
  if (c.kind === 'renews') return `Hi ${first(c.memberName)}, your ${c.plan} membership at ${gym} ends on ${fmtDate(c.date)}. Renew at the front desk to keep training without a break.`;
  return `Hi ${first(c.memberName)}, we miss you at ${gym}! Your ${c.plan} membership ended on ${fmtDate(c.date)}. Renew this week and get back on track.`;
}

/** Who owes money, whose plan is about to end, and who has just lapsed — with the next step for each. */
export function CollectList({ items, gymName, canCollect, onCollect }: { items: CollectItem[]; gymName: string; canCollect: boolean; onCollect: (d: DueRow) => void }) {
  const [all, setAll] = useState(false);
  if (!items.length) return <Empty>Nothing to collect and no renewals due in the next 30 days.</Empty>;
  const shown = all ? items : items.slice(0, 6);
  return (
    <>
      <ul className="g-stagger m-0 mt-3 p-0 list-none divide-y divide-primary/10">
        {shown.map((c) => (
          <li key={c.key} className="flex items-center gap-3 py-3">
            <span className="w-[140px] shrink-0 hidden sm:block">
              {c.kind === 'owes' ? <Badge tone="red">Owes</Badge> : c.kind === 'renews' ? <Badge tone="amber">Renews {fmtDate(c.date, false)}</Badge> : <Badge tone="gray">Ended {fmtDate(c.date, false)}</Badge>}
            </span>
            <span className="min-w-0 flex-1">
              <Link href={`/gym-admin/members/${c.memberId}`} className="block text-[13.5px] font-medium text-gyment-text truncate hover:text-primary-dark">
                {c.memberName}
              </Link>
              <span className="block text-[12px] text-gyment-muted truncate">
                <span className="sm:hidden">{c.kind === 'owes' ? 'Owes' : c.kind === 'renews' ? `Renews ${fmtDate(c.date, false)}` : `Ended ${fmtDate(c.date, false)}`} · </span>
                {c.plan}
              </span>
            </span>
            <span className={`tabular-nums text-[14px] font-semibold shrink-0 ${c.kind === 'owes' ? 'text-danger' : 'text-gyment-text'}`}>{fmtMoney(c.amount)}</span>
            <a href={waLink(c.phone, message(c, gymName))} target="_blank" rel="noreferrer" title="Message on WhatsApp" aria-label={`Message ${c.memberName} on WhatsApp`} className="w-9 h-9 rounded-lg flex items-center justify-center text-[#1f8954] hover:bg-primary/10 shrink-0">
              <WhatsAppIcon className="w-4 h-4" />
            </a>
            {c.kind === 'owes' && c.due && canCollect ? (
              <button type="button" onClick={() => onCollect(c.due!)} className="w-[84px] h-9 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13px] font-semibold cursor-pointer shrink-0">
                Collect
              </button>
            ) : (
              <Link href={`/gym-admin/members/${c.memberId}`} className="w-[84px] h-9 rounded-xl border border-gyment-text/10 text-[13px] font-semibold text-gyment-text inline-flex items-center justify-center hover:bg-gyment-text/[0.03] shrink-0">
                Renew
              </Link>
            )}
          </li>
        ))}
      </ul>
      {items.length > 6 && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-[12.5px] font-semibold text-primary-dark dark:text-primary cursor-pointer">
          {all ? 'Show less' : `Show all ${items.length}`}
        </button>
      )}
    </>
  );
}
