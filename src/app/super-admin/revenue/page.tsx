'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useApi } from '@/hooks/useApi';
import Link from 'next/link';
import { App } from 'antd';
import { motion } from 'framer-motion';
import type { EChartsOption } from 'echarts';
import { ChevronRight, Download } from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { ReactEChart } from '@/components/charts/ReactEChart';
import { useTheme } from '@/context/ThemeContext';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { Badge, CompareText, Empty, InfoTip, Meter, NowPanel, PanelTabs, PeriodFilter, SectionHead, ShareBars } from '@/components/super-admin/analytics/AnalyticsKit';
import { METHOD_META } from '@/components/super-admin/billing/BillingKit';
import { fmtDate, fmtMoney, plural, shortMoney } from '@/lib/formatters';
import { HELP, PAYMENT_KIND_LABEL } from '@/constants/superAdmin';
import { revenueApi } from '@/lib/api/superadmin/revenue.api';
import type { RangeParams } from '@/types/analytics';
import type { PaymentMethod } from '@/types/subscription';
import type { RevenueBreakdownTab, CollectRow } from '@/types/superAdminUi';


const methodLabel = (m: string) => METHOD_META[m as PaymentMethod]?.label ?? m;

export default function RevenuePage() {
  const { message } = App.useApp();
  const { isDark } = useTheme();
  const [params, setParams] = useState<RangeParams>({ range: 'THIS_MONTH' });
  const [tab, setTab] = useState<RevenueBreakdownTab>('type');
  const [showAllCollect, setShowAllCollect] = useState(false);
  const [showAllPay, setShowAllPay] = useState(false);

  const { data, loading, error } = useApi(() => revenueApi.analytics(params), [params]);
  useEffect(() => {
    if (error) message.error(error.message || 'Could not load revenue');
  }, [error, message]);

  const k = data?.kpis;
  const s = data?.snapshot;
  const p = data?.projection;
  const prev = data?.range.previous;
  const muted = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(22,33,27,0.45)';

  const chart = useMemo<EChartsOption>(() => {
    const t = data?.trend ?? [];
    const bars = data?.range.bucket === 'day';
    return {
      backgroundColor: 'transparent',
      grid: { top: 12, right: 8, bottom: 4, left: 4, containLabel: true },
      tooltip: { trigger: 'axis', backgroundColor: '#16211B', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 }, valueFormatter: (v: any) => (v === null || v === undefined ? '—' : fmtMoney(Number(v))) },
      xAxis: { type: 'category', data: t.map((x) => x.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: muted, fontSize: 11, hideOverlap: true } },
      yAxis: { type: 'value', splitNumber: 3, splitLine: { lineStyle: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(22,33,27,0.05)' } }, axisLabel: { color: muted, fontSize: 11, formatter: (v: number) => shortMoney(v) } },
      series: [
        {
          name: data?.range.current.label ?? 'Received',
          type: bars ? 'bar' : 'line',
          data: t.map((x) => x.received),
          smooth: 0.3,
          barMaxWidth: 18,
          itemStyle: { color: '#2fae68', borderRadius: [4, 4, 0, 0] },
          lineStyle: { width: 2.5, color: '#2fae68' },
          areaStyle: bars ? undefined : { color: 'rgba(47,174,104,0.10)' },
          symbol: 'none',
        },
        ...(prev ? [{ name: prev.label, type: 'line' as const, data: t.map((x) => x.previous), smooth: 0.3, symbol: 'none', lineStyle: { width: 1.5, type: 'dashed' as const, color: muted }, itemStyle: { color: muted } }] : []),
      ],
    };
  }, [data, isDark, muted, prev]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [['Date', 'Receipt', 'Gym', 'Plan', 'Method', 'Amount (INR)'], ...data.recentPayments.map((x) => [fmtDate(x.paidAt), x.receiptNo, x.gym, x.plan, methodLabel(x.method), String(x.amount)])];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `gyment-revenue-${data.range.current.label.replace(/[^\w]+/g, '-').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /* Money to collect: overdue first, then open invoices, renewals, trials */
  const collect: CollectRow[] = p
    ? [
        ...p.overdue.map((r) => ({ id: `o${r.invoiceNo}${r.gymId}`, gymId: r.gymId, name: r.gym, badge: r.inGrace ? 'Overdue · grace period' : 'Overdue', tone: 'red' as const, when: `Was due ${fmtDate(r.dueOn, false)}`, amount: r.amount, order: 0 })),
        ...p.pending.map((r) => ({ id: `p${r.invoiceNo}${r.gymId}`, gymId: r.gymId, name: r.gym, badge: 'Invoice sent', tone: 'amber' as const, when: `Due ${fmtDate(r.dueOn, false)}`, amount: r.amount, order: 1 })),
        ...p.renewals.map((r) => ({ id: `r${r.gymId}${r.endsOn}`, gymId: r.gymId, name: r.gym, badge: 'Renewal due', tone: 'green' as const, when: `${r.plan} · renews ${fmtDate(r.endsOn, false)}`, amount: r.amount, order: 2 })),
        ...p.trials.map((r) => ({ id: `t${r.gymId}`, gymId: r.gymId, name: r.gym, badge: 'Trial ending', tone: 'blue' as const, when: `${r.plan} · ends ${fmtDate(r.endsOn, false)} · if they pay`, amount: r.amount, order: 3 })),
      ].sort((a, b) => a.order - b.order)
    : [];
  const overdueGyms = new Set(p?.overdue.map((o) => o.gymId)).size;
  const collectShown = showAllCollect ? collect : collect.slice(0, 6);

  const rows = (() => {
    if (!data) return [];
    if (tab === 'type') return (Object.keys(PAYMENT_KIND_LABEL) as (keyof typeof PAYMENT_KIND_LABEL)[]).map((key) => ({ label: PAYMENT_KIND_LABEL[key], value: data.mix.byKind[key] })).filter((r) => r.value > 0);
    if (tab === 'method') return data.mix.byMethod.map((m) => ({ label: methodLabel(m.method), value: m.amount }));
    if (tab === 'plan') return data.mix.byPlan.map((m) => ({ label: m.name, value: m.amount }));
    return data.topGyms.map((g) => ({ label: g.name, value: g.amount }));
  })();
  const payments = data?.recentPayments ?? [];
  const payShown = showAllPay ? payments : payments.slice(0, 6);
  const rate = k?.collectionRate.value ?? null;
  const unpaidBilled = k ? Math.max(0, k.billed.value - k.received.value) : 0;

  return (
    <>
      <Topbar
        title="Revenue"
        subtitle="Money you have received, money still owed, and what is coming next."
        actions={
          <button type="button" onClick={exportCsv} disabled={!data} className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center gap-2 cursor-pointer hover:border-primary/40 disabled:opacity-60">
            <Download className="w-4 h-4" /> <span className="hidden sm:inline">Export payments</span>
          </button>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-1 pb-10 space-y-5">
        {/* 1 — Right now */}
        <NowPanel
          items={[
            {
              label: 'Monthly income',
              info: HELP.mrr,
              value: s ? fmtMoney(s.mrr) : '—',
              caption: s ? `${plural(s.payingGyms, 'paying gym')} · ${shortMoney(s.arr)} a year` : ' ',
            },
            {
              label: 'Still to collect',
              info: HELP.outstanding,
              value: s ? fmtMoney(s.outstanding) : '—',
              tone: s && s.outstanding > 0 ? 'danger' : undefined,
              caption: s ? (s.outstanding > 0 ? `${plural(overdueGyms, 'gym')} overdue — see the list below` : 'Nothing overdue 🎉') : ' ',
            },
            {
              label: 'Coming in the next 30 days',
              info: HELP.next30,
              value: p ? fmtMoney(p.expected) : '—',
              tone: 'good',
              caption: p ? `${plural(p.renewals.length, 'renewal')}${p.trialPotential > 0 ? ` · +${fmtMoney(p.trialPotential)} if trials convert` : ''}` : ' ',
            },
          ]}
        />

        {/* 2 — Action list */}
        <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Money to collect</h3>
              <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">Who owes you, and who pays next. Click a gym to record a payment.</p>
            </div>
            {collect.length > 0 && <span className="text-[12.5px] text-gyment-muted shrink-0">{plural(collect.length, 'item')}</span>}
          </div>
          {collect.length ? (
            <ul className="m-0 mt-3 p-0 list-none divide-y divide-primary/10">
              {collectShown.map((r) => (
                <li key={r.id}>
                  <Link href={`/super-admin/gyms/${r.gymId}#billing`} className="group flex items-center gap-3 py-3 -mx-2 px-2 rounded-xl hover:bg-primary/[0.04]">
                    <span className="w-[150px] shrink-0 hidden sm:block">
                      <Badge tone={r.tone}>{r.badge}</Badge>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium text-gyment-text truncate">{r.name}</span>
                      <span className="block text-[12px] text-gyment-muted truncate">
                        <span className="sm:hidden">{r.badge} · </span>
                        {r.when}
                      </span>
                    </span>
                    <span className={`tabular-nums text-[14px] font-semibold shrink-0 ${r.tone === 'red' ? 'text-danger' : 'text-gyment-text'}`}>{fmtMoney(r.amount)}</span>
                    <ChevronRight className="w-4 h-4 text-gyment-muted/60 group-hover:text-primary shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Nothing to collect right now.</Empty>
          )}
          {collect.length > 6 && (
            <button type="button" onClick={() => setShowAllCollect((v) => !v)} className="mt-2 text-[12.5px] font-semibold text-primary-dark dark:text-primary cursor-pointer">
              {showAllCollect ? 'Show less' : `Show all ${collect.length}`}
            </button>
          )}
        </motion.section>

        {/* 3 — Received in a period */}
        <SectionHead title="Money received" hint="Pick a period. It is compared with the period just before it." right={<PeriodFilter id="revenue" value={params} onChange={setParams} />} />

        <motion.section variants={dashItem} className={`g-card p-5 sm:p-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6 items-start">
            <div>
              <div className="text-[13px] text-gyment-muted">Received in {data?.range.current.label ?? '…'}</div>
              <div className="mt-1 text-[38px] font-semibold tracking-tight leading-none text-gyment-text tabular-nums">{k ? fmtMoney(k.received.value) : '—'}</div>
              <div className="mt-2 text-[13px]">{k && <CompareText cur={k.received.value} prev={k.received.previous} label={prev?.label} fmt={fmtMoney} />}</div>
            </div>
            <div className="rounded-2xl bg-primary/[0.04] dark:bg-white/[0.03] p-4">
              <div className="flex items-center justify-between text-[13px]">
                <span className="inline-flex items-center gap-1.5 text-gyment-muted">
                  Collected from invoices <InfoTip text={HELP.collected} />
                </span>
                <span className="font-semibold text-gyment-text tabular-nums">{rate != null ? `${rate}%` : '—'}</span>
              </div>
              <div className="mt-2">
                <Meter value={rate} tone={rate != null && rate < 60 ? 'amber' : 'green'} />
              </div>
              <div className="mt-2 text-[12px] text-gyment-muted">
                {k ? (
                  <>
                    {fmtMoney(k.billed.value)} invoiced · {plural(k.payments.value, 'payment')}
                    {unpaidBilled > 0 && <> · <span className="text-danger">{fmtMoney(unpaidBilled)} unpaid</span></>}
                  </>
                ) : (
                  ' '
                )}
              </div>
            </div>
          </div>
          <div className="mt-5">{data && data.trend.some((t) => t.received || t.previous) ? <ReactEChart option={chart} height={220} /> : <Empty>No payments in this period.</Empty>}</div>
          {prev && (
            <div className="mt-2 flex items-center gap-4 text-[11.5px] text-gyment-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-[3px] rounded-full bg-primary" /> {data?.range.current.label}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 border-t-2 border-dashed border-gyment-muted/60" /> {prev.label}
              </span>
            </div>
          )}
        </motion.section>

        {/* 4 — Where it came from + list */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Where the money came from</h3>
              <PanelTabs<RevenueBreakdownTab>
                id="rev-break"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'type', label: 'Type' },
                  { value: 'method', label: 'Method' },
                  { value: 'plan', label: 'Plan' },
                  { value: 'gyms', label: 'Top gyms' },
                ]}
              />
            </div>
            {rows.length ? <ShareBars rows={rows} format={fmtMoney} /> : <Empty>Nothing received in this period.</Empty>}
            {data && (data.kpis.waived.value > 0 || data.kpis.voided.value > 0) && (
              <p className="m-0 mt-4 text-[12px] text-gyment-muted inline-flex items-center gap-1.5">
                Not counted: {fmtMoney(data.kpis.waived.value)} given free (waived) · {fmtMoney(data.kpis.voided.value)} payments undone (voided)
                <InfoTip text={HELP.waivedVoided} />
              </p>
            )}
          </motion.section>

          <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3 mb-2">
              <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Payments</h3>
              <span className="text-[12.5px] text-gyment-muted">{data?.range.current.label}</span>
            </div>
            {payments.length ? (
              <ul className="m-0 p-0 list-none divide-y divide-primary/10">
                {payShown.map((pay) => (
                  <li key={pay.id} className="py-2.5 flex items-center gap-3 text-[13px]">
                    <span className="w-[56px] shrink-0 text-gyment-muted">{fmtDate(pay.paidAt, false)}</span>
                    <span className="min-w-0 flex-1">
                      {pay.gymId ? (
                        <Link href={`/super-admin/gyms/${pay.gymId}#billing`} className="block truncate font-medium text-gyment-text hover:text-primary-dark">
                          {pay.gym}
                        </Link>
                      ) : (
                        <span className="block truncate font-medium text-gyment-text">{pay.gym}</span>
                      )}
                      <span className="block truncate text-[12px] text-gyment-muted">
                        {pay.plan} · {methodLabel(pay.method)}
                      </span>
                    </span>
                    <span className="tabular-nums font-semibold text-gyment-text">{fmtMoney(pay.amount)}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty>No payments in this period.</Empty>
            )}
            {payments.length > 6 && (
              <button type="button" onClick={() => setShowAllPay((v) => !v)} className="mt-2 text-[12.5px] font-semibold text-primary-dark dark:text-primary cursor-pointer">
                {showAllPay ? 'Show less' : `Show all ${payments.length}`}
              </button>
            )}
          </motion.section>
        </div>
      </motion.main>
    </>
  );
}
