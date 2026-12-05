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
import { Badge, CompareText, Empty, GymStatusBar, InfoTip, Meter, PanelTabs, PeriodFilter, SectionHead, ShareBars } from '@/components/super-admin/analytics/AnalyticsKit';
import { HELP, attentionTone } from '@/constants/superAdmin';
import { fmtDate, pct, plural, titleCase } from '@/lib/formatters';
import { reportsApi } from '@/lib/api/superadmin/reports.api';
import type { GymBrief, RangeParams } from '@/types/analytics';
import type { ReportsGymTab } from '@/types/superAdminUi';



function HealthRow({ title, info, value, sentence, prev, prevLabel, goodWhenUp = true, tone }: { title: string; info: string; value: number | null | undefined; sentence: string; prev: number | null | undefined; prevLabel?: string; goodWhenUp?: boolean; tone?: 'green' | 'red' | 'amber' }) {
  return (
    <div className="py-4">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 text-[13.5px] font-medium text-gyment-text">
          {title} <InfoTip text={info} />
        </span>
        <span className="text-[18px] font-semibold tabular-nums text-gyment-text">{pct(value)}</span>
      </div>
      <div className="mt-2">
        <Meter value={value} tone={tone} />
      </div>
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[12px]">
        <span className="text-gyment-muted">{sentence}</span>
        {value != null && <CompareText cur={value} prev={prev} label={prevLabel} fmt={(n) => `${Math.round(n * 10) / 10}`} unit=" pts" goodWhenUp={goodWhenUp} />}
      </div>
    </div>
  );
}

function GymRows({ rows, empty, note }: { rows: GymBrief[]; empty: string; note: (g: GymBrief) => string }) {
  if (!rows.length) return <Empty>{empty}</Empty>;
  return (
    <ul className="m-0 p-0 list-none divide-y divide-primary/10 max-h-[360px] overflow-y-auto pr-1">
      {rows.map((g) => (
        <li key={g.gymId} className="py-2.5 flex items-center justify-between gap-3 text-[13px]">
          <Link href={`/super-admin/gyms/${g.gymId}`} className="min-w-0 truncate text-gyment-text hover:text-primary-dark">
            {g.name} <span className="text-gyment-muted">· {[g.city, g.plan].filter(Boolean).join(' · ')}</span>
          </Link>
          <span className="text-[12px] text-gyment-muted shrink-0">{note(g)}</span>
        </li>
      ))}
    </ul>
  );
}

export default function ReportsPage() {
  const { message } = App.useApp();
  const { isDark } = useTheme();
  const [params, setParams] = useState<RangeParams>({ range: 'THIS_MONTH' });
  const [tab, setTab] = useState<ReportsGymTab>('new');

  const { data, loading, error } = useApi(() => reportsApi.gyms(params), [params]);
  useEffect(() => {
    if (error) message.error(error.message || 'Could not load reports');
  }, [error, message]);

  const k = data?.kpis;
  const prev = data?.range.previous;
  const muted = isDark ? 'rgba(255,255,255,0.45)' : 'rgba(22,33,27,0.45)';

  const chart = useMemo<EChartsOption>(() => {
    const t = data?.trend ?? [];
    return {
      backgroundColor: 'transparent',
      grid: { top: 12, right: 8, bottom: 4, left: 4, containLabel: true },
      tooltip: { trigger: 'axis', backgroundColor: '#16211B', borderWidth: 0, textStyle: { color: '#fff', fontSize: 12 }, valueFormatter: (v: any) => String(Math.abs(Number(v) || 0)) },
      xAxis: { type: 'category', data: t.map((x) => x.label), axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: muted, fontSize: 11, hideOverlap: true } },
      yAxis: { type: 'value', minInterval: 1, splitNumber: 3, splitLine: { lineStyle: { color: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(22,33,27,0.05)' } }, axisLabel: { color: muted, fontSize: 11, formatter: (v: number) => String(Math.abs(v)) } },
      series: [
        { name: 'New', type: 'bar', stack: 'g', data: t.map((x) => x.newGyms), barMaxWidth: 14, itemStyle: { color: '#2fae68', borderRadius: [4, 4, 0, 0] } },
        { name: 'Lost', type: 'bar', stack: 'g', data: t.map((x) => -x.lostGyms), barMaxWidth: 14, itemStyle: { color: '#ef4444', borderRadius: [0, 0, 4, 4] } },
      ],
    };
  }, [data, isDark, muted]);

  const exportCsv = () => {
    if (!data) return;
    const rows: string[][] = [['List', 'Gym', 'Code', 'City', 'Plan', 'Note']];
    data.newGyms.forEach((g) => rows.push(['New', g.name, g.code, g.city ?? '', g.plan ?? '', fmtDate(g.createdAt)]));
    data.lostGyms.forEach((g) => rows.push(['Lost', g.name, g.code, g.city ?? '', g.plan ?? '', g.status]));
    data.atRisk.forEach((g) => rows.push(['Needs attention', g.name, g.code, '', g.plan ?? '', g.reason]));
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `gyment-gyms-${data.range.current.label.replace(/[^\w]+/g, '-').toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const net = k?.netGrowth.value ?? 0;
  const st = data?.state;

  return (
    <>
      <Topbar
        title="Reports"
        subtitle="How many gyms you have, who joined, who left, and who needs a call."
        actions={
          <button type="button" onClick={exportCsv} disabled={!data} className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center gap-2 cursor-pointer hover:border-primary/40 disabled:opacity-60">
            <Download className="w-4 h-4" /> <span className="hidden sm:inline">Export</span>
          </button>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 pt-1 pb-10 space-y-5">
        {/* 1 — Right now */}
        <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center gap-5 lg:gap-10">
            <div className="shrink-0">
              <div className="text-[13px] font-medium text-gyment-muted">Your gyms right now</div>
              <div className="mt-1 flex items-baseline gap-2">
                <span className="text-[38px] font-semibold tracking-tight leading-none text-gyment-text tabular-nums">{st?.total ?? '—'}</span>
                <span className="text-[14px] text-gyment-muted">gyms</span>
              </div>
            </div>
            <div className="flex-1 min-w-0">
              <GymStatusBar state={st} />
            </div>
          </div>
        </motion.section>

        {/* 2 — Needs attention */}
        <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Needs your attention</h3>
              <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">Gyms to call this week. Red is most urgent.</p>
            </div>
            {!!data?.atRisk.length && <span className="text-[12.5px] text-gyment-muted shrink-0">{plural(data.atRisk.length, 'gym')}</span>}
          </div>
          {data?.atRisk.length ? (
            <ul className="m-0 mt-3 p-0 list-none divide-y divide-primary/10">
              {data.atRisk.map((g) => (
                <li key={g.gymId}>
                  <Link href={`/super-admin/gyms/${g.gymId}`} className="group flex items-center gap-3 py-3 -mx-2 px-2 rounded-xl hover:bg-primary/[0.04]">
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13.5px] font-medium text-gyment-text truncate">{g.name}</span>
                      <span className="block text-[12px] text-gyment-muted truncate">{[g.code, g.plan].filter(Boolean).join(' · ')}</span>
                    </span>
                    <Badge tone={attentionTone(g.reason, g.severity)}>{g.reason}</Badge>
                    <ChevronRight className="w-4 h-4 text-gyment-muted/60 group-hover:text-primary shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Empty>Every gym is in good standing. 🎉</Empty>
          )}
        </motion.section>

        {/* 3 — Growth over a period */}
        <SectionHead title="Growth" hint="Pick a period. It is compared with the period just before it." right={<PeriodFilter id="reports" value={params} onChange={setParams} />} />

        <motion.section variants={dashItem} className={`g-card p-5 sm:p-6 transition-opacity ${loading ? 'opacity-60' : ''}`}>
          <div className="text-[13px] text-gyment-muted">{data?.range.current.label ?? '…'}</div>
          <div className="mt-2 grid grid-cols-3 max-w-[520px] gap-4">
            <div>
              <div className="text-[12.5px] text-gyment-muted">Joined</div>
              <div className="text-[30px] font-semibold leading-tight tabular-nums text-primary-dark dark:text-primary">{k?.newGyms.value ?? '—'}</div>
            </div>
            <div>
              <div className="text-[12.5px] text-gyment-muted">Left</div>
              <div className="text-[30px] font-semibold leading-tight tabular-nums text-danger">{k?.lostGyms.value ?? '—'}</div>
            </div>
            <div>
              <div className="text-[12.5px] text-gyment-muted inline-flex items-center gap-1.5">
                Net change <InfoTip text={HELP.netChange} />
              </div>
              <div className={`text-[30px] font-semibold leading-tight tabular-nums ${net < 0 ? 'text-danger' : 'text-gyment-text'}`}>{k ? `${net > 0 ? '+' : ''}${net}` : '—'}</div>
            </div>
          </div>
          <div className="mt-2 text-[13px]">{k && <CompareText cur={net} prev={k.netGrowth.previous} label={prev?.label} fmt={(n) => plural(n, 'gym')} />}</div>
          <div className="mt-5">{data?.trend.some((t) => t.newGyms || t.lostGyms) ? <ReactEChart option={chart} height={200} /> : <Empty>No gyms joined or left in this period.</Empty>}</div>
          <div className="mt-2 flex items-center gap-4 text-[11.5px] text-gyment-muted">
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-primary" /> Joined</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-red-500" /> Left</span>
          </div>
        </motion.section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Health */}
          <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
            <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Are gyms staying?</h3>
            <div className="mt-1 divide-y divide-primary/10">
              <HealthRow
                title="Renewed on time"
                info={HELP.renewal}
                value={k?.renewalRate.value}
                prev={k?.renewalRate.previous}
                prevLabel={prev?.label}
                sentence={data ? (data.detail.renewalsDue ? `${data.detail.renewed} of ${plural(data.detail.renewalsDue, 'plan')} that ended were renewed` : 'No plans ended in this period') : ''}
              />
              <HealthRow
                title="Trials that paid"
                info={HELP.trialConversion}
                value={k?.trialConversion.value}
                prev={k?.trialConversion.previous}
                prevLabel={prev?.label}
                sentence={data ? (k?.trialsStarted.value ? `${data.detail.trialsConverted} of ${plural(k.trialsStarted.value, 'trial')} became paid` : 'No trials started in this period') : ''}
              />
              <HealthRow
                title="Gyms lost"
                info={HELP.churn}
                value={k?.churnRate.value}
                prev={k?.churnRate.previous}
                prevLabel={prev?.label}
                goodWhenUp={false}
                tone="red"
                sentence={data ? `${k?.lostGyms.value ?? 0} of ${plural(data.detail.runningAtStart, 'gym')} running at the start left` : ''}
              />
            </div>
          </motion.section>

          {/* Gyms */}
          <motion.section variants={dashItem} className="g-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
              <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Gyms</h3>
              <PanelTabs<ReportsGymTab>
                id="rep-gyms"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: 'new', label: `Joined (${k?.newGyms.value ?? 0})` },
                  { value: 'lost', label: `Left (${k?.lostGyms.value ?? 0})` },
                  { value: 'plan', label: 'By plan' },
                  { value: 'city', label: 'By city' },
                ]}
              />
            </div>
            {tab === 'new' && <GymRows rows={data?.newGyms ?? []} empty="No new gyms in this period." note={(g) => `Joined ${fmtDate(g.createdAt, false)}`} />}
            {tab === 'lost' && <GymRows rows={data?.lostGyms ?? []} empty="No gyms left in this period." note={(g) => titleCase(g.status)} />}
            {tab === 'plan' &&
              (data?.planMix.length ? (
                <div>
                  <ShareBars rows={data.planMix.map((x) => ({ label: x.plan, value: x.gyms }))} format={(n) => plural(n, 'gym')} />
                  <p className="m-0 mt-3 text-[12px] text-gyment-muted">Billing: {data.cycleMix.MONTHLY} monthly · {data.cycleMix.YEARLY} yearly</p>
                </div>
              ) : (
                <Empty>No gyms on a plan.</Empty>
              ))}
            {tab === 'city' && (data?.cities.length ? <ShareBars rows={data.cities.map((c) => ({ label: c.city, value: c.count }))} format={(n) => plural(n, 'gym')} /> : <Empty>No gyms yet.</Empty>)}
          </motion.section>
        </div>
      </motion.main>
    </>
  );
}
