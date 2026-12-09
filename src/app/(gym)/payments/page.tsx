'use client';

import { CountUp } from '@/components/shared/CountUp';
import React, { useEffect, useMemo, useState } from 'react';
import { DatePicker, Select } from 'antd';
import dayjs from 'dayjs';
import { motion } from 'framer-motion';
import { Plus } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { PanelTabs } from '@/components/super-admin/analytics/AnalyticsKit';
import { ListPagination, PillButton, SkeletonRows } from '@/components/gym-admin/shared/list/ListKit';
import { CollectModal } from '@/components/gym-admin/member-profile/CollectModal';
import { RenewModal } from '@/components/gym-admin/member-profile/RenewModal';
import { DuesList, ReceivedList } from '@/components/gym-admin/payments-page/PaymentLists';
import { RecordPaymentModal } from '@/components/gym-admin/payments-page/RecordPaymentModal';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useApi } from '@/hooks/useApi';
import { usePagedQuery } from '@/hooks/usePagedQuery';
import { paymentsPageApi } from '@/lib/api/gymadmin/payments.api';
import { membershipPlansApi } from '@/lib/api/gymadmin/membershipPlans.api';
import { PAY_METHODS } from '@/constants/members';
import { fmtMoney, plural } from '@/lib/formatters';
import type { MemberPeriod, MemberProfile } from '@/types/memberships';
import type { DueRow, PaymentList } from '@/types/paymentsPage';

type Tab = 'dues' | 'payments';
type Filters = { range: string; method: string; from: string; to: string };

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'custom', label: 'Pick dates…' },
];

const toPeriod = (d: DueRow): MemberPeriod => ({
  id: d.periodId, plan: d.plan, startDate: d.startDate, endDate: d.endDate, status: d.overdue ? 'ended' : 'current',
  total: d.total, discount: 0, paid: d.paid, balance: d.balance, daysLeft: null, totalDays: 1, payments: [], canCancel: false,
});

/** What a gym owner needs from Payments: who owes, take a payment, today's cash, find a receipt. */
export default function PaymentsPage() {
  const { gymName, hasFeature } = useGymAdmin();
  const canCollect = hasFeature('payments');
  const [tab, setTab] = useState<Tab>('dues');
  const [dueSearch, setDueSearch] = useState('');
  const [collect, setCollect] = useState<{ memberId: string; period: MemberPeriod } | null>(null);
  const [renew, setRenew] = useState<MemberProfile | null>(null);
  const [record, setRecord] = useState(false);
  // dashboard quick action: ?record=1 opens the modal straight away
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('record') !== '1') return;
    window.history.replaceState(null, '', window.location.pathname);
    const t = setTimeout(() => setRecord(true), 0);
    return () => clearTimeout(t);
  }, []);

  const summary = useApi(() => paymentsPageApi.summary(), []);
  const dues = useApi(() => paymentsPageApi.dues(), []);
  const plans = useApi(() => membershipPlansApi.planOptions(), []);
  const list = usePagedQuery<PaymentList, Filters>((q) => paymentsPageApi.list(q), { range: 'today', method: 'all', from: '', to: '' });

  const s = summary.data;
  const mine = s?.scope === "mine";
  const dueItems = useMemo(() => {
    const t = dueSearch.trim().toLowerCase();
    const all = dues.data ?? [];
    return t ? all.filter((d) => `${d.memberName} ${d.memberCode} ${d.phone}`.toLowerCase().includes(t)) : all;
  }, [dues.data, dueSearch]);

  const refresh = () => {
    summary.reload();
    dues.reload();
    list.reload();
  };

  const todaySplit = s ? PAY_METHODS.filter((m) => s.today.byMethod[m.value]).map((m) => `${m.label} ${fmtMoney(s.today.byMethod[m.value])}`).join(' · ') : '';
  const data = list.data;
  const totals = data?.counts;

  return (
    <>
      <GymAdminTopbar fab={canCollect ? [{ icon: Plus, label: 'Record payment', onClick: () => setRecord(true) }] : undefined} title="Payments" subtitle="Who owes you, and every payment received." actions={canCollect ? <PillButton icon={Plus} onClick={() => setRecord(true)}>Record payment</PillButton> : undefined} />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        {/* three numbers */}
        <motion.div variants={dashItem} className="flex sm:grid sm:grid-cols-3 gap-3 overflow-x-auto snap-x snap-mandatory scroll-px-4 [scrollbar-width:none] -mx-4 px-4 sm:mx-0 sm:px-0 sm:overflow-visible">
          <button type="button" onClick={() => setTab('dues')} className="g-card g-lift shrink-0 w-[68%] sm:w-auto snap-start px-4 sm:px-5 py-3.5 sm:py-4 text-left cursor-pointer active:scale-[0.98]">
            <div className="text-[13px] text-gyment-muted">Due</div>
            <div className={`mt-1 text-[24px] sm:text-[28px] font-semibold tabular-nums ${s && s.dues.amount > 0 ? 'text-danger' : 'text-gyment-text'}`}>{s ? <CountUp to={s.dues.amount} money /> : '—'}</div>
            <div className="text-[12.5px] text-gyment-muted">{s ? (s.dues.members ? `from ${plural(s.dues.members, 'member')}` : 'Everyone is paid up') : ' '}</div>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('payments');
              list.setFilter('range', 'today');
            }}
            className="g-card g-lift shrink-0 w-[68%] sm:w-auto snap-start px-4 sm:px-5 py-3.5 sm:py-4 text-left cursor-pointer active:scale-[0.98]"
          >
            <div className="text-[13px] text-gyment-muted">{mine ? 'You collected today' : 'Collected today'}</div>
            <div className="mt-1 text-[24px] sm:text-[28px] font-semibold tabular-nums text-[#1f8954]">{s ? <CountUp to={s.today.amount} money /> : '—'}</div>
            <div className="text-[12.5px] text-gyment-muted truncate">{s ? todaySplit || 'Nothing yet today' : ' '}</div>
          </button>
          {!mine && <button
            type="button"
            onClick={() => {
              setTab('payments');
              list.setFilter('range', 'month');
            }}
            className="g-card g-lift shrink-0 w-[68%] sm:w-auto snap-start px-4 sm:px-5 py-3.5 sm:py-4 text-left cursor-pointer active:scale-[0.98]"
          >
            <div className="text-[13px] text-gyment-muted">This month</div>
            <div className="mt-1 text-[24px] sm:text-[28px] font-semibold tabular-nums text-gyment-text">{s ? <CountUp to={s.month.amount} money /> : '—'}</div>
            <div className="text-[12.5px] text-gyment-muted">{s ? plural(s.month.count, 'payment') : ' '}</div>
          </button>}
        </motion.div>

        <motion.section variants={dashItem} className="g-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <PanelTabs<Tab>
              id="pay-tabs"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'dues', label: `Dues${dues.data ? ` (${dues.data.length})` : ''}` },
                { value: 'payments', label: 'Payments' },
              ]}
            />
          </div>

          {tab === 'dues' ? (
            <>
              <input value={dueSearch} onChange={(e) => setDueSearch(e.target.value)} placeholder="Find a member" aria-label="Find a member with dues" className="mt-1 w-full sm:w-[320px] h-10 px-4 rounded-full border border-primary/15 bg-white/80 dark:bg-white/[0.04] text-[14px] outline-none focus:border-primary" />
              <div className="mt-2">
                {dues.loading && !dues.data ? <SkeletonRows rows={4} /> : <DuesList items={dueItems} gymName={gymName} canCollect={canCollect} onCollect={(d) => setCollect({ memberId: d.memberId, period: toPeriod(d) })} />}
              </div>
            </>
          ) : (
            <>
              <div className="mt-1 flex flex-wrap items-center gap-2.5">
                <input value={list.search} onChange={(e) => list.setSearch(e.target.value)} placeholder="Name, mobile, receipt no. or UPI ref" aria-label="Search payments" className="w-full sm:w-[300px] h-10 px-4 rounded-full border border-primary/15 bg-white/80 dark:bg-white/[0.04] text-[14px] outline-none focus:border-primary" />
                {mine ? <span className="h-10 px-3.5 rounded-full g-glass border inline-flex items-center text-[13px] text-gyment-muted">Your payments today</span> : <Select aria-label="Date" value={list.filters.range} onChange={(v) => list.setFilter('range', v)} options={RANGES} className="auth-pill-select w-[calc(50%-5px)] sm:w-[150px]" />}
                {!mine && list.filters.range === 'custom' && (
                  <DatePicker.RangePicker
                    allowClear={false}
                    format="D MMM YYYY"
                    disabledDate={(d) => d.isAfter(dayjs(), 'day')}
                    value={list.filters.from ? [dayjs(list.filters.from), dayjs(list.filters.to || list.filters.from)] : null}
                    onChange={(v) => {
                      list.setFilter('from', v?.[0]?.format('YYYY-MM-DD') ?? '');
                      list.setFilter('to', v?.[1]?.format('YYYY-MM-DD') ?? '');
                    }}
                    className="h-10 rounded-full"
                  />
                )}
                <Select aria-label="Method" value={list.filters.method} onChange={(v) => list.setFilter('method', v)} options={[{ value: 'all', label: 'All methods' }, ...PAY_METHODS.map((m) => ({ value: m.value, label: m.label }))]} className="auth-pill-select w-[calc(50%-5px)] sm:w-[150px]" />
              </div>
              {totals && data && (
                <div className="mt-4 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px] text-gyment-muted">
                  <span>Showing</span>
                  <span className="text-[17px] font-semibold text-gyment-text tabular-nums">{fmtMoney(totals.amount)}</span>
                  <span>from {plural(data.total, 'payment')}</span>
                  {PAY_METHODS.filter((m) => totals.byMethod[m.value]).map((m) => (
                    <span key={m.value}>· {m.label} {fmtMoney(totals.byMethod[m.value])}</span>
                  ))}
                </div>
              )}
              <div className={`mt-1 transition-opacity ${list.loading && data ? 'opacity-60' : ''}`}>{list.loading && !data ? <SkeletonRows rows={5} /> : <ReceivedList items={data?.items ?? []} gymName={gymName} />}</div>
              {data && data.total > data.pageSize && (
                <div className="pt-3">
                  <ListPagination page={data.page} pageSize={data.pageSize} total={data.total} noun="payments" onChange={list.setPage} />
                </div>
              )}
            </>
          )}
        </motion.section>
      </motion.main>

      <RecordPaymentModal
        open={record}
        onClose={() => setRecord(false)}
        onCollect={(memberId, period) => {
          setRecord(false);
          setCollect({ memberId, period });
        }}
        onRenew={(m) => {
          setRecord(false);
          setRenew(m);
        }}
      />
      <CollectModal open={!!collect} memberId={collect?.memberId ?? ''} period={collect?.period ?? null} onClose={() => setCollect(null)} onDone={refresh} />
      <RenewModal open={!!renew} member={renew} plans={plans.data ?? []} onClose={() => setRenew(null)} onDone={refresh} />
    </>
  );
}
