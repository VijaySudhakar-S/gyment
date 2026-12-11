'use client';

import { useMemo, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import Link from 'next/link';
import { motion } from 'framer-motion';
import type { EChartsOption } from 'echarts';
import { ChevronRight, Plus, Sparkles } from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { ReactEChart } from '@/components/charts/ReactEChart';
import { AddGymModal } from '@/components/super-admin/gyms/AddGymModal';
import { useTheme } from '@/context/ThemeContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { dashItem, dashStagger, greetingFor, todayLabel } from '@/components/shared/DashboardKit';
import { Badge, CompareText, Empty, GymStatusBar, InfoTip, ShareBars } from '@/components/super-admin/analytics/AnalyticsKit';
import { fmtDate, fmtMoney, initials2, plural, shortMoney, titleCase } from '@/lib/formatters';
import { GYM_STATUS_TONE, HELP, attentionTone } from '@/constants/superAdmin';
import { dashboardApi } from '@/lib/api/superadmin/dashboard.api';
import { revenueApi } from '@/lib/api/superadmin/revenue.api';
import { reportsApi } from '@/lib/api/superadmin/reports.api';
import { CountUp, DashboardPanel } from '@/components/super-admin/dashboard/DashboardParts';

export default function DashboardPage() {
  const { isDark } = useTheme();
  const [addOpen, setAddOpen] = useState(false);
  const dash = useApi(() => dashboardApi.getOverview(), []);
  const revApi = useApi(() => revenueApi.analytics({ range: 'THIS_MONTH' }), []);
  const gymApi = useApi(() => reportsApi.gyms({ range: 'THIS_MONTH' }), []);
  const overview = dash.data;
  const rev = revApi.data;
  const gyms = gymApi.data;
  const loading = dash.loading || revApi.loading || gymApi.loading;
  const reloadAll = () => {
    dash.reload();
    revApi.reload();
    gymApi.reload();
  };

  const firstName = (tokenStorage.getUser<{ name?: string }>()?.name ?? '').split(' ')[0];
  const s = rev?.snapshot;
  const k = rev?.kpis;
  const p = rev?.projection;
  const st = gyms?.state;
  const muted = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(22,33,27,0.45)';

  /* Hero sparkline — last 6 months collected */
  const spark = useMemo<EChartsOption>(() => {
    const d = overview?.revenueTrends.data ?? [];
    return {
      backgroundColor: 'transparent',
      grid: { top: 6, right: 4, bottom: 4, left: 4 },
      tooltip: { trigger: 'axis', backgroundColor: '#16211B', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 }, valueFormatter: (v: any) => fmtMoney(Number(v)) },
      xAxis: { type: 'category', show: false, data: overview?.revenueTrends.labels ?? [], boundaryGap: false },
      yAxis: { type: 'value', show: false },
      series: [{ type: 'line', data: d, smooth: 0.35, symbol: 'circle', symbolSize: 5, lineStyle: { width: 2.5, color: '#1f8954' }, itemStyle: { color: '#1f8954' }, areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(47,174,104,0.30)' }, { offset: 1, color: 'rgba(47,174,104,0)' }] } } }],
    };
  }, [overview]);

  /* 6-month bar chart */
  const bars = useMemo<EChartsOption>(() => {
    const t = overview?.revenueTrends;
    return {
      backgroundColor: 'transparent',
      grid: { top: 16, right: 6, bottom: 4, left: 4, containLabel: true },
      tooltip: { trigger: 'axis', backgroundColor: '#16211B', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 }, valueFormatter: (v: any) => fmtMoney(Number(v)) },
      xAxis: { type: 'category', data: t?.labels ?? [], axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: muted, fontSize: 11 } },
      yAxis: { type: 'value', splitNumber: 3, splitLine: { lineStyle: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(22,33,27,0.05)' } }, axisLabel: { color: muted, fontSize: 11, formatter: (v: number) => shortMoney(v) } },
      series: [
        {
          type: 'bar',
          data: (t?.data ?? []).map((v, i, a) => ({ value: v, itemStyle: { color: i === a.length - 1 ? '#2fae68' : isDark ? 'rgba(47,174,104,0.35)' : '#bfe8d0', borderRadius: [6, 6, 0, 0] } })),
          barMaxWidth: 34,
          label: { show: true, position: 'top', color: muted, fontSize: 10.5, formatter: (x: any) => (x.value ? shortMoney(Number(x.value)) : '') },
        },
      ],
    };
  }, [overview, isDark, muted]);

  const planRows = (overview?.subscriptionDistribution ?? []).filter((d) => d.value > 0).map((d) => ({ label: d.name, value: d.value }));
  const attention = gyms?.atRisk ?? [];

  return (
    <>
      <Topbar
        title={<>{firstName ? `${greetingFor()}, ${firstName}` : greetingFor()} <motion.span className="inline-block origin-[70%_70%]" initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1, rotate: [0, 18, -10, 14, 0] }} transition={{ duration: 1.2, delay: 0.45 }}>👋</motion.span></>}
        subtitle={`${todayLabel()} · Here’s your business at a glance.`}
        actions={
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="group inline-flex items-center justify-center gap-2 h-10 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13.5px] font-semibold cursor-pointer transition-colors active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" /> Add gym
          </button>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-1 pb-10 space-y-5">
        {/* 1 — Light hero: money at a glance */}
        <motion.section
          variants={dashItem}
          className="relative overflow-hidden rounded-[26px] border border-primary/15 bg-[linear-gradient(135deg,#f3fcf7_0%,#e3f6eb_50%,#d2f0de_100%)] dark:bg-[linear-gradient(135deg,rgba(47,174,104,0.16),rgba(47,174,104,0.05))] dark:border-white/10 p-5 sm:p-7"
        >
          {/* soft decorative blobs */}
          <motion.span aria-hidden className="pointer-events-none absolute -top-20 -right-16 w-72 h-72 rounded-full bg-primary/15 blur-3xl" animate={{ scale: [1, 1.08, 1] }} transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }} />
          <span aria-hidden className="pointer-events-none absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-[#b9f0cf]/40 dark:bg-primary/10 blur-3xl" />

          <div className="relative grid grid-cols-1 lg:grid-cols-[1.1fr_1fr] gap-6 lg:gap-10 items-center">
            <div>
              <div className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white/70 dark:bg-white/10 text-[12px] font-semibold text-primary-dark dark:text-primary">
                <span className="relative flex w-2 h-2">
                  <span className="absolute inline-flex w-full h-full rounded-full bg-primary opacity-60 animate-ping" />
                  <span className="relative inline-flex w-2 h-2 rounded-full bg-primary" />
                </span>
                Monthly income
                <InfoTip text={HELP.mrr} />
              </div>
              <div className="mt-3 text-[40px] sm:text-[52px] font-semibold tracking-[-0.03em] leading-none text-[#0f3d26] dark:text-white tabular-nums">
                {s ? <CountUp value={s.mrr} format={(n) => fmtMoney(n)} /> : '—'}
              </div>
              <div className="mt-2 text-[13.5px] text-[#2c5a41] dark:text-white/70">{s ? `${plural(s.payingGyms, 'paying gym')} · ${shortMoney(s.arr)} a year` : ' '}</div>

              <div className="mt-6 grid grid-cols-1 min-[480px]:grid-cols-3 gap-2 sm:gap-3 max-w-[560px]">
                {[
                  { label: 'Received this month', value: k ? fmtMoney(k.received.value) : '—', sub: k && <CompareText cur={k.received.value} prev={k.received.previous} label={rev?.range.previous?.label ?? "last month"} fmt={shortMoney} />, href: '/super-admin/revenue' },
                  { label: 'Still to collect', value: s ? fmtMoney(s.outstanding) : '—', danger: !!s && s.outstanding > 0, sub: s && s.outstanding > 0 ? 'Overdue invoices' : 'All paid up', href: '/super-admin/revenue' },
                  { label: 'Next 30 days', value: p ? fmtMoney(p.expected) : '—', sub: p ? plural(p.renewals.length, 'renewal') : ' ', href: '/super-admin/revenue' },
                ].map((x) => (
                  <motion.div key={x.label} whileHover={{ y: -3 }} transition={{ type: 'spring', stiffness: 400, damping: 28 }}>
                    <Link href={x.href} className="block h-full rounded-2xl bg-white/75 dark:bg-white/[0.06] border border-white dark:border-white/10 p-3 sm:p-3.5 hover:shadow-[0_8px_24px_rgba(31,137,84,0.12)] transition-shadow">
                      <div className="text-[11.5px] sm:text-[12px] text-gyment-muted leading-tight">{x.label}</div>
                      <div className={`mt-1 text-[15px] sm:text-[18px] font-semibold tabular-nums truncate ${x.danger ? 'text-danger' : 'text-gyment-text'}`}>{x.value}</div>
                      <div className="mt-0.5 text-[11px] sm:text-[11.5px] text-gyment-muted truncate">{x.sub}</div>
                    </Link>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white/60 dark:bg-white/[0.04] border border-white dark:border-white/10 p-4">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <span className="text-[12.5px] font-medium text-gyment-muted">Money received · last 6 months</span>
                <span className="text-[12.5px] font-semibold text-gyment-text tabular-nums">{s ? `${fmtMoney(s.collectedAllTime)} all time` : ''}</span>
              </div>
              <div className="mt-2">{overview ? <ReactEChart option={spark} height={150} /> : <div className="h-[150px]" />}</div>
              <div className="flex justify-between text-[11px] text-gyment-muted mt-1">
                {(overview?.revenueTrends.labels ?? []).map((l) => (
                  <span key={l}>{l}</span>
                ))}
              </div>
            </div>
          </div>
        </motion.section>

        {/* 2 — Gyms at a glance */}
        <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-10">
            <div className="shrink-0 flex items-end gap-6">
              <div>
                <div className="text-[13px] font-medium text-gyment-muted">Your gyms</div>
                <div className="mt-1 text-[36px] font-semibold tracking-tight leading-none text-gyment-text tabular-nums">{st ? <CountUp value={st.total} format={String} /> : '—'}</div>
              </div>
              {gyms && gyms.kpis.newGyms.value > 0 && (
                <div className="pb-1 inline-flex items-center gap-1 text-[12.5px] font-semibold text-primary-dark dark:text-primary">
                  <Sparkles className="w-3.5 h-3.5" /> +{gyms.kpis.newGyms.value} this month
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <GymStatusBar state={st} />
            </div>
            <Link href="/super-admin/gyms" className="shrink-0 self-start lg:self-center inline-flex items-center gap-1 h-9 px-4 rounded-full border border-primary/20 text-[13px] font-semibold text-gyment-text hover:border-primary/50 transition-colors">
              All gyms <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </motion.section>

        {/* 3 — To do + revenue trend */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.15fr] gap-5">
          <DashboardPanel title="Needs your attention" hint={attention.length ? `${plural(attention.length, 'gym')} to follow up` : 'Nothing to follow up'} href="/super-admin/notifications" linkLabel="Notifications">
            {attention.length ? (
              <ul className="m-0 p-0 list-none divide-y divide-primary/10">
                {attention.slice(0, 6).map((g, i) => (
                  <motion.li key={g.gymId} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.25 + i * 0.05 }}>
                    <Link href={`/super-admin/gyms/${g.gymId}`} className="group flex items-center gap-3 py-2.5 -mx-2 px-2 rounded-xl hover:bg-primary/[0.04]">
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-medium text-gyment-text truncate">{g.name}</span>
                        <span className="block text-[12px] text-gyment-muted truncate">{g.plan ?? 'No plan'}</span>
                      </span>
                      <Badge tone={attentionTone(g.reason, g.severity)}>{g.reason}</Badge>
                      <ChevronRight className="w-4 h-4 text-gyment-muted/50 group-hover:text-primary shrink-0" />
                    </Link>
                  </motion.li>
                ))}
              </ul>
            ) : (
              <Empty>{loading ? 'Loading…' : 'Every gym is in good standing. 🎉'}</Empty>
            )}
          </DashboardPanel>

          <DashboardPanel title="Money received by month" hint="Payments recorded, last 6 months" href="/super-admin/revenue" linkLabel="Revenue">
            {overview && overview.revenueTrends.data.some(Boolean) ? <ReactEChart option={bars} height={250} /> : <Empty>{loading ? 'Loading…' : 'No payments yet.'}</Empty>}
          </DashboardPanel>
        </div>

        {/* 4 — Newest gyms + plans */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-5">
          <DashboardPanel title="Newest gyms" hint="The last 5 gyms added" href="/super-admin/gyms">
            {overview?.recentGyms.length ? (
              <ul className="m-0 p-0 list-none divide-y divide-primary/10">
                {overview.recentGyms.map((g) => (
                  <li key={g.id}>
                    <Link href={`/super-admin/gyms/${g.id}`} className="group flex items-center gap-3 py-2.5 -mx-2 px-2 rounded-xl hover:bg-primary/[0.04]">
                      <span className="w-9 h-9 rounded-xl bg-primary/10 text-primary-dark dark:text-primary flex items-center justify-center text-[12.5px] font-semibold shrink-0">
                        {initials2(g.name)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[13.5px] font-medium text-gyment-text truncate">{g.name}</span>
                        <span className="block text-[12px] text-gyment-muted truncate">
                          {[g.city || g.location, g.activeSubscription?.planName].filter(Boolean).join(' · ')} · added {fmtDate(String(g.createdAt), false)}
                        </span>
                      </span>
                      <Badge tone={GYM_STATUS_TONE[g.status] ?? 'gray'}>{titleCase(g.status)}</Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>{loading ? 'Loading…' : 'No gyms yet — add your first one.'}</Empty>
            )}
          </DashboardPanel>

          <DashboardPanel title="Gyms by plan" hint="Paying gyms on each plan right now" href="/super-admin/plans" linkLabel="Plans">
            {planRows.length ? <ShareBars rows={planRows} format={(n) => plural(n, 'gym')} /> : <Empty>{loading ? 'Loading…' : 'No gyms on a plan yet.'}</Empty>}
            {gyms && (gyms.cycleMix.MONTHLY > 0 || gyms.cycleMix.YEARLY > 0) && (
              <p className="m-0 mt-4 text-[12px] text-gyment-muted">
                Billing: {gyms.cycleMix.MONTHLY} monthly · {gyms.cycleMix.YEARLY} yearly
              </p>
            )}
          </DashboardPanel>
        </div>
      </motion.main>

      <AddGymModal open={addOpen} onClose={() => setAddOpen(false)} onSuccess={reloadAll} />
    </>
  );
}
