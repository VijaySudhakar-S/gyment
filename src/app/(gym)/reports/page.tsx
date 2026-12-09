'use client';

import { useRestricted } from '@/hooks/useRestricted';
import { CountUp } from '@/components/shared/CountUp';
import React, { useMemo, useState } from 'react';
import { App, DatePicker, Dropdown } from 'antd';
import dayjs, { type Dayjs } from 'dayjs';
import type { EChartsOption } from 'echarts';
import { motion } from 'framer-motion';
import { CalendarClock, Download, Loader2, Lock, UserX, Wallet } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { ReactEChart } from '@/components/charts/ReactEChart';
import { CompareText, Empty, SectionHead } from '@/components/super-admin/analytics/AnalyticsKit';
import { ProfitCard } from '@/components/gym-admin/analytics/ProfitCard';
import { useGymRole } from '@/hooks/useGymRole';
import { usePermissions } from '@/hooks/usePermissions';
import { PeriodPicker } from '@/components/gym-admin/analytics/PeriodPicker';
import { ActionList, Card, CohortTable, Heatmap, Locked, PeopleList, TrainerTable } from '@/components/gym-admin/analytics/AnalyticsBlocks';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useTheme } from '@/context/ThemeContext';
import { useApi } from '@/hooks/useApi';
import { useGymPayInfo } from '@/hooks/useGymPayInfo';
import { analyticsApi, type AnalyticsQuery } from '@/lib/api/gymadmin/analytics.api';
import { fmtDate, fmtMoney, plural, shortMoney } from '@/lib/formatters';
import { duesReminder, missYouReminder, renewalReminder } from '@/lib/share/memberMessages';
import type { Kpi } from '@/types/analyticsGym';

const RANGES = [
  { value: 'month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: '3m', label: '3 months' },
  { value: 'custom', label: 'Custom' },
];

function Num({ label, kpi, fmt = (n: number) => n.toLocaleString('en-IN'), tone, sub, cmp }: { label: string; kpi?: Kpi; fmt?: (n: number) => string; tone?: string; sub?: React.ReactNode; cmp: string }) {
  return (
    <div className="px-5 py-4 min-w-0">
      <div className="text-[13px] text-gyment-muted">{label}</div>
      <div className={`mt-1 text-[26px] font-semibold tabular-nums leading-tight ${tone ?? 'text-gyment-text'}`}>{kpi ? (Number.isInteger(kpi.value) ? <CountUp to={kpi.value} money={fmt === fmtMoney} /> : fmt(kpi.value)) : <span className="g-bone inline-block h-7 w-24 align-middle" />}</div>
      <div className="mt-0.5 text-[12.5px] min-h-[18px] truncate">{!kpi && !sub ? <span className="g-bone inline-block h-3 w-40 mt-1.5" /> : sub ?? (kpi?.previous !== undefined ? <CompareText cur={kpi.value} prev={kpi.previous} label={cmp} fmt={fmt} /> : null)}</div>
    </div>
  );
}

/** Analytics in plain words: how the gym is doing, who needs a nudge, and (on higher plans) renewals, busy hours and retention. */
export default function AnalyticsPage() {
  const { message } = App.useApp();
  const { gymName, availablePlans, hasAnalytics } = useGymAdmin();
  const { isDark } = useTheme();
  const pay = useGymPayInfo();
  const { isAdmin: isOwner } = useGymRole();
  const perm = usePermissions();
  const rs = useRestricted();
  const [q, setQ] = useState<AnalyticsQuery>({ range: 'month' });
  const [exporting, setExporting] = useState(false);

  // Two requests: what doesn't depend on the filter loads once; the period part reloads fast on each switch.
  const base = useApi(() => analyticsApi.get({ range: 'month', part: 'static' }), []);
  const api = useApi(() => analyticsApi.get({ ...q, part: 'period' }), [q]);
  const d = api.data;
  const st = base.data?.basic;
  const b = d?.basic && st ? { ...d.basic, monthly: st.monthly, attention: st.attention, kpis: { ...d.basic.kpis, dues: st.kpis.dues } } : undefined;
  const s = d?.standard;
  const a = base.data?.advanced;
  const switching = api.loading && !!d;
  const isStd = hasAnalytics('moderate');
  const isAdv = hasAnalytics('advanced');
  const cmp = q.cfrom ? (d?.range.compareLabel ?? '') : q.range === 'month' ? 'same days last month' : 'the period before';
  const muted = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(22,33,27,0.45)';

  const planFor = (level: 'moderate' | 'advanced') => {
    const order: Record<string, number> = { basic: 0, moderate: 1, advanced: 2 };
    const p = (availablePlans as { name: string; analyticsLevel?: string; monthlyPrice?: number }[]).filter((x) => order[x.analyticsLevel ?? 'basic'] >= order[level]).sort((x, y) => (x.monthlyPrice ?? 0) - (y.monthlyPrice ?? 0))[0];
    return p?.name ?? null;
  };

  const chart = useMemo<EChartsOption>(() => {
    const t = b?.monthly ?? [];
    const last = t.length - 1;
    return {
      animationDuration: 400,
      backgroundColor: 'transparent',
      grid: { top: 28, right: 8, bottom: 4, left: 8, containLabel: true },
      tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(47,174,104,0.06)' } }, backgroundColor: '#16211B', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 }, valueFormatter: (v: unknown) => fmtMoney(Number(v ?? 0)) },
      xAxis: { type: 'category', data: t.map((x) => x.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: muted, fontSize: 12, margin: 12 } },
      yAxis: { type: 'value', show: false },
      series: [
        {
          type: 'bar',
          barWidth: '42%',
          data: t.map((x, i) => ({
            value: x.amount,
            itemStyle: {
              borderRadius: [8, 8, 8, 8],
              color: i === last ? { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#2fae68' }, { offset: 1, color: '#1f8954' }] } : isDark ? 'rgba(47,174,104,0.35)' : 'rgba(47,174,104,0.28)',
            },
          })),
          label: { show: true, position: 'top', color: isDark ? '#e6efe9' : '#16211B', fontSize: 12, fontWeight: 600, formatter: (p: { value?: unknown }) => (Number(p.value) ? shortMoney(Number(p.value)) : '') },
          showBackground: true,
          backgroundStyle: { color: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(22,33,27,0.03)', borderRadius: 8 },
        },
      ],
    };
  }, [b, isDark, muted]);

  const monthStats = useMemo(() => {
    const t = b?.monthly ?? [];
    if (!t.length) return null;
    const total = t.reduce((x, m) => x + m.amount, 0);
    const best = t.reduce((x, m) => (m.amount > x.amount ? m : x), t[0]);
    return { avg: Math.round(total / t.length), best };
  }, [b]);

  const doExport = async (type: 'members' | 'payments' | 'checkins') => {
    try {
      setExporting(true);
      await analyticsApi.exportCsv(type, { range: q.range, from: d?.range.from, to: d?.range.to });
    } catch (e) {
      message.error((e as Error).message || 'Export failed');
    } finally {
      setExporting(false);
    }
  };
  const toRange = (v: [Dayjs | null, Dayjs | null] | null) => (v && v[0] ? [v[0].format('YYYY-MM-DD'), (v[1] ?? v[0]).format('YYYY-MM-DD')] : ['', '']);
  const pickRange = (v: string) => {
    if (v === 'custom') setQ((x) => ({ ...x, range: 'custom', from: dayjs().subtract(29, 'day').format('YYYY-MM-DD'), to: dayjs().format('YYYY-MM-DD') }));
    else setQ((x) => ({ range: v, cfrom: x.cfrom, cto: x.cto }));
  };

  return (
    <>
      <GymAdminTopbar
        title="Analytics"
        subtitle="How your gym is doing, and who needs a nudge."
        actions={
          <div className="flex items-center gap-2">
            <PeriodPicker
            value={q}
            onChange={(p) => setQ(p)}
            dates={d?.range ? { from: d.range.from, to: d.range.to } : undefined}
            compareText={d?.range.compareLabel ?? 'the period before'}
            canCompare={isAdv}
            busy={switching}
          />
          {isStd && !perm.can('reports.export') ? (
            <button type="button" onClick={() => rs.notify('Exporting to Excel')} className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-muted inline-flex items-center gap-2 cursor-pointer">
              <Lock className="w-3.5 h-3.5" /> <span className="hidden sm:inline">Export to Excel</span>
            </button>
          ) : isStd ? (
            <Dropdown trigger={['click']} menu={{ items: [{ key: 'members', label: 'All members' }, { key: 'payments', label: 'Payments in this period' }, { key: 'checkins', label: 'Check-ins in this period' }], onClick: ({ key }) => doExport(key as 'members') }}>
              <button type="button" disabled={exporting} className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center gap-2 cursor-pointer disabled:opacity-60">
                <Download className="w-4 h-4" /> <span className="hidden sm:inline">Export to Excel</span>
              </button>
            </Dropdown>
          ) : null}
          </div>
        }
      />

      <main className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4 g-stagger">
        {(api.error || base.error) && !d && <div className="g-card p-6 text-[13.5px] text-danger">{(api.error ?? base.error)?.message}</div>}

        {/* 2 — act on these */}
        {/* <Card title="Needs your attention" hint="Tap Remind to open WhatsApp with a ready message.">
          {b ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              <ActionList
                title={b.attention.reminderDays === 7 ? 'Plan ends this week' : `Plan ends in ${b.attention.reminderDays} days`}
                icon={CalendarClock}
                tone="amber"
                total={b.attention.endingSoon.total}
                people={b.attention.endingSoon.people}
                detail={(p) => `${p.plan} · ends ${p.endDate ? fmtDate(p.endDate) : '—'}`}
                empty="No plans ending this week."
                more={{ href: '/members', label: 'See all in Members' }}
                message={(p) => renewalReminder(gymName, p)}
              />
              <ActionList
                title="Pending payments"
                icon={Wallet}
                tone="red"
                total={b.attention.owes.total}
                people={b.attention.owes.people}
                detail={(p) => (
                  <>
                    <span className="text-danger font-semibold">{fmtMoney(p.amount ?? 0)}</span> · {p.plan} 
                  </>
                )}
                empty="Everyone is paid up."
                more={{ href: '/payments', label: 'See all in Payments' }}
                message={(p) => duesReminder(gymName, p, pay.upiId)}
              />
              <ActionList
                title={`Not coming (${b.attention.awayDays}+ days)`}
                icon={UserX}
                tone="gray"
                total={b.attention.away.total}
                people={b.attention.away.people}
                detail={(p) => `${p.lastVisit ? `Last came ${fmtDate(p.lastVisit)}` : 'Hasn’t come yet'} · ${p.phone}`}
                empty="Everyone has been in this week."
                more={{ href: '/attendance', label: 'See all in Check-in' }}
                message={(p) => missYouReminder(gymName, p)}
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">{[0, 1, 2].map((i) => <div key={i} className="rounded-2xl bg-gyment-text/[0.02] p-4 space-y-3"><span className="g-bone h-4 w-32" /><span className="g-bone h-10 w-full" /><span className="g-bone h-10 w-full" /></div>)}</div>
          )}
        </Card> */}


        {/* ── THIS PERIOD (follows the filter) ── */}

        <div className={`space-y-4 transition-opacity duration-300 ${switching ? 'opacity-60' : 'opacity-100'}`}>
          <section className="g-card p-0 overflow-hidden">
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-primary/10">
              <Num label="Money collected" kpi={b?.kpis.collected} fmt={fmtMoney} cmp={cmp} />
              <Num label="New members" kpi={b?.kpis.newJoins} cmp={cmp} />
              <Num label="Check-ins" kpi={b?.kpis.checkins} cmp={cmp} />
              <Num label="Visits a day" kpi={b?.kpis.avgPerDay} cmp={cmp} sub={b ? <span className="text-gyment-muted">{plural(b.kpis.activeMembers.value, 'active member')} today</span> : undefined} />
            </div>
          </section>
        {/* Standard */}
        {!isStd ? (
          <Locked title="Renewals and busy hours" level="Standard" planName={planFor('moderate')} />
        ) : !s ? (
          <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.4fr] gap-4" aria-busy="true">
            <div className="g-card p-5 sm:p-6 xl:h-[400px]">
              <span className="g-bone h-5 w-40" /><span className="g-bone mt-2 h-3.5 w-56" />
              <span className="g-bone mt-6 h-5 w-64" /><span className="g-bone mt-3 h-2.5 w-full !rounded-full" />
              <div className="mt-6 space-y-4">{[0, 1, 2].map((i) => <div key={i} className="flex items-center gap-3"><div className="flex-1 space-y-2"><span className="g-bone h-3.5 w-36" /><span className="g-bone h-3 w-52" /></div><span className="g-bone w-8 h-8 !rounded-full" /></div>)}</div>
            </div>
            <div className="g-card p-5 sm:p-6 xl:h-[400px]">
              <span className="g-bone h-5 w-40" /><span className="g-bone mt-2 h-3.5 w-56" />
              <div className="mt-6 grid grid-cols-[40px_repeat(19,minmax(0,1fr))] gap-[5px]">{Array.from({ length: 7 * 20 }).map((_, i) => <span key={i} className={i % 20 === 0 ? 'g-bone h-3 w-7 mt-1.5' : 'g-bone h-6 !rounded-md'} />)}</div>
            </div>
          </div>
        ) : (
          s && (
            <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.4fr] gap-4 items-stretch">
              <Card className="xl:h-[400px] flex flex-col" title="Did they renew?" hint="Members whose plan finished in this period">
                {s.renewals.ended ? (
                  <>
                    <p className="m-0 text-[17px] text-gyment-text">
                      <b className="text-[#1f8954]">{s.renewals.renewed}</b> out of <b>{s.renewals.ended}</b> member{s.renewals.ended === 1 ? '' : 's'} renewed
                    </p>
                    <div className="mt-2 flex h-2.5 rounded-full overflow-hidden bg-red-100 dark:bg-red-500/15">
                      <span className="bg-[#2fae68]" style={{ width: `${(s.renewals.renewed / s.renewals.ended) * 100}%` }} />
                    </div>
                    {s.renewals.lapsed.length > 0 && <div className="mt-4 text-[13px] font-semibold text-gyment-text">Not renewed yet — message them</div>}
                    <div className="min-h-0 flex-1 overflow-y-auto -mr-2 pr-2">
                      <PeopleList items={s.renewals.lapsed} gymName={gymName} kind="lapsed" />
                    </div>
                  </>
                ) : (
                  <Empty>No plans finished in this period.</Empty>
                )}
              </Card>
              <Card className="xl:h-[400px]" title="Busy days & hours" hint={s.attendance.busiest ? `Busiest: ${s.attendance.busiest}` : undefined}>
                {s.attendance.heatmap.flat().some(Boolean) ? <Heatmap data={s.attendance.heatmap} /> : <Empty>No check-ins in this period.</Empty>}
              </Card>
            </div>
          )
        )}

        </div>

        {/* ── OVER TIME (not affected by the filter) ── */}
        <SectionHead title="Over time" hint="Long-term trends — not affected by the date filter." />
        {isOwner && <ProfitCard />}
        {/* 3 — money over time */}
        <Card
          title="Money collected per month"
          hint="Last 6 months · this month in dark green"
          right={
            monthStats && (
              <div className="flex gap-5 text-right">
                <div>
                  <div className="text-[12px] text-gyment-muted">Monthly average</div>
                  <div className="text-[15px] font-semibold tabular-nums text-gyment-text">{fmtMoney(monthStats.avg)}</div>
                </div>
                <div>
                  <div className="text-[12px] text-gyment-muted">Best month</div>
                  <div className="text-[15px] font-semibold tabular-nums text-gyment-text">{monthStats.best.label} · {shortMoney(monthStats.best.amount)}</div>
                </div>
              </div>
            )
          }
        >
          {b ? (b.monthly.some((m) => m.amount) ? <ReactEChart option={chart} height={240} /> : <Empty>No payments in the last 6 months.</Empty>) : <div className="h-[220px] flex items-end gap-3 px-2">{[40, 65, 50, 80, 60, 90].map((h, i) => <span key={i} className="g-bone flex-1 !rounded-lg" style={{ height: `${h}%` }} />)}</div>}
        </Card>

        {/* Advanced */}
        {!isAdv ? (
          <Locked title="Members slipping away, retention and trainers" level="Advanced" planName={planFor('advanced')} />
        ) : (
          a && (
            <>
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
                <Card title="Coming less often" hint="These members were regular but have slowed down. Message them before they stop.">
                  <PeopleList items={a.atRisk} gymName={gymName} kind="risk" />
                </Card>
                <Card title="Are new members staying?" hint="Members who joined each month, and how many are still with you today">
                  <CohortTable rows={a.cohorts} />
                </Card>
              </div>
              <Card title="Trainers" hint="Last 30 days of visits · renewals in the last 90 days">
                <TrainerTable rows={a.trainers} />
              </Card>
            </>
          )
        )}
      </main>
    </>
  );
}
