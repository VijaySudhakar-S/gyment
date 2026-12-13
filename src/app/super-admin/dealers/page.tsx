'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { App, Pagination, Switch } from 'antd';
import { motion } from 'framer-motion';
import { BadgeIndianRupee, BarChart3, ChevronRight, Download, Handshake, Loader2, MonitorPlay, Search, Settings2, Users } from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { useApi } from '@/hooks/useApi';
import { dealersApi } from '@/lib/api/superadmin/dealers.api';
import { PayModal, StatusPill, Tabs, WhatsAppIcon, inr, tdsHint, waPartner } from '@/components/super-admin/dealers/DealerKit';
import type { DealerSettings, DealerStatusT, PayoutDue } from '@/types/dealer';

type Tab = 'partners' | 'payouts' | 'report' | 'settings';

/** Partner (dealer) program: applications, partners, monthly payouts and the rules. */
export default function DealersPage() {
  const [tab, setTab] = useState<Tab>('partners');
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get('tab') as Tab | null;
    if (t && ['partners', 'payouts', 'report', 'settings'].includes(t)) setTimeout(() => setTab(t), 0);
  }, []);
  return (
    <>
      <Topbar
        title="Partners"
        subtitle="People who bring gyms to Gyment and earn a share of what those gyms pay."
        actions={
          <a href="/partner" target="_blank" rel="noreferrer" className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center gap-2 hover:border-primary/40">
            <Handshake className="w-4 h-4" /> <span className="hidden sm:inline">Partner sign-up page</span>
          </a>
        }
      />
      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-10 space-y-4">
        <motion.div variants={dashItem}>
          <Tabs<Tab>
            id="dealers"
            value={tab}
            onChange={setTab}
            tabs={[
              { value: 'partners', label: <span className="inline-flex items-center gap-2"><Users className="w-4 h-4" /> Partners</span> },
              { value: 'payouts', label: <span className="inline-flex items-center gap-2"><BadgeIndianRupee className="w-4 h-4" /> Payouts due</span> },
              { value: 'report', label: <span className="inline-flex items-center gap-2"><BarChart3 className="w-4 h-4" /> Report</span> },
              { value: 'settings', label: <span className="inline-flex items-center gap-2"><Settings2 className="w-4 h-4" /> Program rules</span> },
            ]}
          />
        </motion.div>
        <motion.div variants={dashItem}>
          {tab === 'partners' ? <Partners /> : tab === 'payouts' ? <Payouts /> : tab === 'report' ? <Report /> : <Rules />}
        </motion.div>
      </motion.main>
    </>
  );
}

/* ───────── partners ───────── */

const FILTERS: { value: '' | DealerStatusT; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'PENDING', label: 'New' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'SUSPENDED', label: 'Paused' },
  { value: 'REJECTED', label: 'Rejected' },
];

function Partners() {
  const [status, setStatus] = useState<'' | DealerStatusT>('');
  const [search, setSearch] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    const t = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);
  const { data, loading, error } = useApi(() => dealersApi.list({ status: status || undefined, search: q || undefined, page }), [status, q, page]);

  return (
    <div className="space-y-3">
      <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gyment-muted" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, mobile, code or city" aria-label="Search partners" className="w-full h-11 pl-10 pr-3 rounded-2xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[14px] text-gyment-text outline-none focus:border-primary" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
          {FILTERS.map((f) => {
            const n = f.value ? data?.counts[f.value] : undefined;
            const on = status === f.value;
            return (
              <button key={f.label} type="button" onClick={() => { setStatus(f.value); setPage(1); }} className={`shrink-0 h-10 px-3.5 rounded-full text-[13px] font-semibold border cursor-pointer ${on ? 'bg-primary text-white border-primary' : 'border-gyment-text/10 text-gyment-muted hover:text-gyment-text'}`}>
                {f.label}{n ? ` ${n}` : ''}
                {f.value === 'PENDING' && (data?.counts.PENDING ?? 0) > 0 && !on && <span className="ml-1.5 inline-block w-2 h-2 rounded-full bg-amber-500 align-middle" />}
              </button>
            );
          })}
        </div>
      </div>

      {error && !data ? (
        <p className="m-0 py-10 text-center text-[14px] text-red-600">{error.message}</p>
      ) : !data || loading && !data ? (
        <div className="space-y-2 animate-pulse">{[0, 1, 2, 3].map((i) => <div key={i} className="h-16 rounded-2xl bg-gyment-text/[0.05]" />)}</div>
      ) : data.items.length === 0 ? (
        <div className="g-card !rounded-[22px] py-12 text-center">
          <Handshake className="mx-auto w-8 h-8 text-primary" />
          <p className="m-0 mt-2 text-[15px] font-semibold text-gyment-text">{q || status ? 'No partners match' : 'No partners yet'}</p>
          <p className="m-0 mt-1 text-[13px] text-gyment-muted">Share your partner sign-up page ({typeof window !== 'undefined' ? window.location.origin : ''}/partner) with people who know gym owners.</p>
        </div>
      ) : (
        <div className="g-card !rounded-[22px] overflow-hidden">
          <div className="hidden md:grid grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1fr_24px] gap-3 px-4 h-10 items-center text-[12px] font-semibold text-gyment-muted border-b border-gyment-text/[0.06]">
            <span>Partner</span><span>Status</span><span>Gyms</span><span>Earned</span><span>Ready to pay</span><span />
          </div>
          <div className="divide-y divide-gyment-text/[0.06]">
            {data.items.map((d) => (
              <Link key={d.id} href={`/super-admin/dealers/${d.id}`} className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1fr_24px] gap-3 px-4 py-3 items-center !text-gyment-text hover:bg-gyment-text/[0.02]">
                <span className="min-w-0 flex items-center gap-3">
                  <span className="w-10 h-10 shrink-0 rounded-xl app-sidebar-surface text-white font-bold flex items-center justify-center">{d.name.charAt(0).toUpperCase()}</span>
                  <span className="min-w-0">
                    <span className="block text-[14px] font-semibold truncate">{d.name}</span>
                    <span className="block text-[12px] text-gyment-muted truncate">{d.code} · {d.city} · {d.phone}</span>
                  </span>
                </span>
                <span className="md:hidden"><StatusPill s={d.status} /></span>
                <span className="hidden md:block"><StatusPill s={d.status} /></span>
                <span className="hidden md:block text-[13.5px]">{d.payingGyms} paying / {d.gyms} <span className="text-gyment-muted">· {d.level}</span></span>
                <span className="hidden md:block text-[13.5px] tabular-nums">{inr(d.earned)}</span>
                <span className={`hidden md:block text-[13.5px] font-semibold tabular-nums ${d.ready > 0 ? 'text-primary-dark dark:text-primary' : 'text-gyment-muted'}`}>{inr(d.ready)}</span>
                <ChevronRight className="hidden md:block w-4 h-4 text-gyment-muted" />
              </Link>
            ))}
          </div>
        </div>
      )}
      {data && data.pages > 1 && (
        <div className="flex justify-center"><Pagination current={data.page} total={data.total} pageSize={25} showSizeChanger={false} onChange={setPage} /></div>
      )}
    </div>
  );
}

/* ───────── payouts ───────── */

function Payouts() {
  const { message } = App.useApp();
  const { data, loading, error, reload } = useApi(() => dealersApi.payouts(), []);
  const [paying, setPaying] = useState<PayoutDue | null>(null);
  // financial year by default (Apr → today) — what your CA needs for TDS
  const fy = (() => { const d = new Date(); const y = d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-04-01`; })();
  const [from, setFrom] = useState(fy);
  const [to, setTo] = useState(() => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }));
  const [dl, setDl] = useState(false);
  const exportCsv = async () => {
    setDl(true);
    try {
      await dealersApi.exportPayouts(from, to);
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setDl(false);
    }
  };
  const total = (data?.items ?? []).reduce((a, x) => a + x.amount, 0);
  if (error && !data) return <p className="m-0 py-10 text-center text-[14px] text-red-600">{error.message}</p>;
  if (!data || (loading && !data)) return <div className="space-y-2 animate-pulse">{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-2xl bg-gyment-text/[0.05]" />)}</div>;
  return (
    <div className="space-y-3">
      <div className="g-card !rounded-[22px] p-4 flex flex-wrap items-center gap-4">
        <div className="flex-1 min-w-[200px]">
          <div className="text-[12.5px] font-semibold text-gyment-muted">Due to partners now</div>
          <div className="text-[28px] font-extrabold tabular-nums text-gyment-text">{inr(total)}</div>
        </div>
        <p className="m-0 text-[12.5px] text-gyment-muted max-w-md">Only partners with {inr(data.minPayout)}+ ready are listed; smaller amounts carry over. Pay from your phone by UPI, then mark it paid here with the reference number.</p>
      </div>
      <div className="g-card !rounded-[22px] p-4 flex flex-wrap items-end gap-3">
        <div className="flex-1 min-w-[200px]">
          <div className="text-[14px] font-semibold text-gyment-text">Download paid payouts (CSV)</div>
          <div className="text-[12.5px] text-gyment-muted">For your accounts and TDS filing — partner, PAN, commission, TDS, paid amount and reference.</div>
        </div>
        <label className="text-[12px] text-gyment-muted">From<input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="block mt-1 h-10 px-3 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[13.5px] text-gyment-text" /></label>
        <label className="text-[12px] text-gyment-muted">To<input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} className="block mt-1 h-10 px-3 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[13.5px] text-gyment-text" /></label>
        <button type="button" onClick={exportCsv} disabled={dl} className="h-10 px-4 rounded-xl bg-primary/10 text-primary-dark dark:text-primary text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60">{dl ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Download CSV</button>
      </div>
      {data.items.length === 0 ? (
        <div className="g-card !rounded-[22px] py-12 text-center">
          <BadgeIndianRupee className="mx-auto w-8 h-8 text-primary" />
          <p className="m-0 mt-2 text-[15px] font-semibold text-gyment-text">Nothing to pay right now</p>
          <p className="m-0 mt-1 text-[13px] text-gyment-muted">Commissions become payable after the waiting period.</p>
        </div>
      ) : (
        <div className="grid gap-2.5 md:grid-cols-2">
          {data.items.map((p) => (
            <div key={p.dealerId} className="g-card !rounded-[20px] p-4">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <Link href={`/super-admin/dealers/${p.dealerId}`} className="text-[14.5px] font-semibold !text-gyment-text hover:!text-primary">{p.name}</Link>
                  <div className="text-[12px] text-gyment-muted">{p.code} · {p.count} item{p.count === 1 ? '' : 's'}</div>
                  <div className={`mt-1 text-[12.5px] ${p.upiId ? 'text-gyment-text' : 'text-amber-700 dark:text-amber-400'}`}>{p.upiId ? `UPI: ${p.upiId}` : 'No UPI ID yet'}</div>
                  {tdsHint(p) > 0 && <div className="text-[12px] text-amber-700 dark:text-amber-400">TDS may apply{p.pan ? '' : ' · no PAN added'}</div>}
                </div>
                <div className="text-right">
                  <div className="text-[20px] font-extrabold tabular-nums text-gyment-text">{inr(p.amount)}</div>
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                <a href={waPartner(p.phone, p.upiId ? `Hi ${p.name.split(' ')[0]}, sending your Gyment partner payout of ${inr(p.amount)} today.` : `Hi ${p.name.split(' ')[0]}, your Gyment partner payout of ${inr(p.amount)} is ready. Please add your UPI ID in the partner app (Me tab).`)} target="_blank" rel="noreferrer" className="h-10 px-3 rounded-xl bg-[#25D366]/12 !text-[#128c4a] text-[13px] font-semibold inline-flex items-center gap-1.5">
                  <WhatsAppIcon className="w-4 h-4" color="#25D366" /> Message
                </a>
                <button type="button" onClick={() => setPaying(p)} className="flex-1 h-10 rounded-xl bg-primary text-white text-[13.5px] font-semibold cursor-pointer">I’ve paid — mark paid</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <PayModal due={paying} onClose={() => setPaying(null)} onDone={() => { setPaying(null); reload(); }} />
    </div>
  );
}

/* ───────── settings ───────── */

function Rules() {
  const { message } = App.useApp();
  const { data, error, reload } = useApi(() => dealersApi.settings(), []);
  const [s, setS] = useState<DealerSettings | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<{ text: string; field?: string | null } | null>(null);
  useEffect(() => {
    if (data) setTimeout(() => setS(data.settings), 0);
  }, [data]);
  if (error && !data) return <p className="m-0 py-10 text-center text-[14px] text-red-600">{error.message}</p>;
  if (!s || !data) return <div className="h-96 rounded-[22px] bg-gyment-text/[0.05] animate-pulse" />;

  const num = (k: keyof DealerSettings) => (e: React.ChangeEvent<HTMLInputElement>) => setS({ ...s, [k]: Number(e.target.value.replace(/\D/g, '') || 0) });
  const input = (bad?: boolean) => `w-full h-10 px-3 rounded-xl border bg-white/80 dark:bg-white/[0.04] text-[14px] text-gyment-text outline-none focus:border-primary ${bad ? 'border-red-400' : 'border-gyment-text/10'}`;
  // a plain function (not a component), so inputs keep focus while typing
  const field = ({ k, label, hint, suffix }: { k: keyof DealerSettings; label: string; hint?: string; suffix?: string }) => (
    <label key={k} className="block">
      <span className="text-[13px] font-medium text-gyment-text">{label}</span>
      <span className="relative block mt-1">
        <input inputMode="numeric" className={input(err?.field === k)} value={String(s[k] ?? '')} onChange={num(k)} />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12.5px] text-gyment-muted">{suffix}</span>}
      </span>
      {hint && <span className="block mt-1 text-[12px] text-gyment-muted">{hint}</span>}
    </label>
  );
  const save = async () => {
    setErr(null);
    setSaving(true);
    try {
      const r = await dealersApi.saveSettings(s);
      if (r.data) setS(r.data);
      message.success('Partner rules saved');
    } catch (e) {
      const x = e as Error & { field?: string | null };
      setErr({ text: x.message, field: x.field });
    } finally {
      setSaving(false);
    }
  };
  const example = Math.floor((1000 * s.rate1) / 100);
  return (
    <div className="g-card !rounded-[22px] p-5 space-y-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Partner program</h3>
          <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">When off, nobody can apply and no new commission is earned.</p>
        </div>
        <Switch checked={s.enabled} onChange={(v) => setS({ ...s, enabled: v })} />
      </div>
      <section>
        <h3 className="m-0 text-[14.5px] font-semibold text-gyment-text">Commission levels</h3>
        <p className="m-0 mt-0.5 mb-3 text-[12.5px] text-gyment-muted">Percent of every gym payment. The level depends on how many of the partner’s gyms are paying right now.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl border border-gyment-text/[0.08] p-3 space-y-2"><div className="text-[13px] font-semibold">🥉 Starter</div>{field({ k: 'rate1', label: 'Commission', suffix: '%' })}<p className="m-0 text-[12px] text-gyment-muted">From the first gym</p></div>
          <div className="rounded-2xl border border-gyment-text/[0.08] p-3 space-y-2"><div className="text-[13px] font-semibold">🥈 Silver</div>{field({ k: 'rate2', label: 'Commission', suffix: '%' })}{field({ k: 'tier2Gyms', label: 'From paying gyms' })}</div>
          <div className="rounded-2xl border border-amber-400/40 p-3 space-y-2"><div className="text-[13px] font-semibold">🥇 Gold</div>{field({ k: 'rate3', label: 'Commission', suffix: '%' })}{field({ k: 'tier3Gyms', label: 'From paying gyms' })}</div>
        </div>
      </section>
      <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {field({ k: 'bonus', label: 'First-payment bonus', suffix: '₹', hint: 'One time, when a new gym pays for the first time. 0 = off.' })}
        {field({ k: 'months', label: 'Pay commission for', suffix: 'months', hint: '0 = for as long as the gym keeps paying.' })}
        {field({ k: 'holdDays', label: 'Waiting period', suffix: 'days', hint: 'Commission becomes payable after this, in case the gym asks for a refund.' })}
        {field({ k: 'minPayout', label: 'Minimum payout', suffix: '₹', hint: 'Smaller amounts carry over to next month.' })}
      </section>
      <section>
        <label className="block">
          <span className="text-[13px] font-medium text-gyment-text">Demo gym</span>
          <select className={`${input()} mt-1`} value={s.demoGymId ?? ''} onChange={(e) => setS({ ...s, demoGymId: e.target.value || null })}>
            <option value="">No demo</option>
            {data.gyms.map((g) => <option key={g.id} value={g.id}>{g.name}{g.city ? ` · ${g.city}` : ''}</option>)}
          </select>
          <span className="block mt-1 text-[12px] text-gyment-muted">Partners open this gym read-only to show owners. Never pick a real customer’s gym.</span>
        </label>
        {!s.demoGymId && <DemoGymButton onCreated={() => { reload(); message.info('Set as the demo gym — partners can use “Show the demo” now.'); }} />}
      </section>
      <div className="rounded-2xl bg-primary/[0.07] p-3 text-[13px] text-gyment-text">Example: a gym paying ₹1,000/month earns a Starter partner <b>₹{example}</b> every month{s.bonus ? <>, plus <b>₹{s.bonus}</b> on its first payment</> : null}.</div>
      {err && <p role="alert" className="m-0 text-[13px] text-red-600">{err.text}</p>}
      <div className="flex justify-end">
        <button type="button" disabled={saving} onClick={save} className="h-11 px-6 rounded-xl bg-primary text-white text-[14px] font-semibold cursor-pointer disabled:opacity-60">Save rules</button>
      </div>
    </div>
  );
}

/* ───────── report ───────── */

function Report() {
  const { data, error } = useApi(() => dealersApi.report(), []);
  if (error && !data) return <p className="m-0 py-10 text-center text-[14px] text-red-600">{error.message}</p>;
  if (!data) return <div className="h-96 rounded-[22px] bg-gyment-text/[0.05] animate-pulse" />;
  const total = data.revenue.partner + data.revenue.direct;
  const share = total ? Math.round((data.revenue.partner / total) * 100) : 0;
  const max = Math.max(1, ...data.months.map((m) => m.partner + m.direct));
  const label = (m: string) => new Date(`${m}-15T12:00:00+05:30`).toLocaleDateString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' });
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { l: 'Revenue from partner gyms', v: inr(data.revenue.partner), s: `${share}% of the last 12 months` },
          { l: 'Revenue from direct sign-ups', v: inr(data.revenue.direct), s: 'Last 12 months' },
          { l: 'Gyms brought by partners', v: String(data.gyms.partner), s: `${data.gyms.direct} came directly` },
          { l: 'Commission earned by partners', v: inr(data.commission), s: 'All time, not cancelled' },
        ].map((x) => (
          <div key={x.l} className="g-card !rounded-[20px] p-4">
            <div className="text-[12.5px] text-gyment-muted">{x.l}</div>
            <div className="mt-1 text-[24px] font-extrabold tabular-nums text-gyment-text">{x.v}</div>
            <div className="text-[12px] text-gyment-muted">{x.s}</div>
          </div>
        ))}
      </div>
      <div className="g-card !rounded-[22px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Monthly revenue: partner vs direct</h3>
          <div className="flex items-center gap-4 text-[12.5px] text-gyment-muted">
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-primary" /> Partner gyms</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-3 h-3 rounded bg-primary/30" /> Direct</span>
          </div>
        </div>
        <div className="mt-5 flex items-end gap-2 h-48">
          {data.months.map((m) => {
            const t = m.partner + m.direct;
            return (
              <div key={m.month} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5" title={`${label(m.month)}: partner ${inr(m.partner)}, direct ${inr(m.direct)}`}>
                <div className="w-full max-w-[40px] flex flex-col justify-end rounded-lg overflow-hidden" style={{ height: `${Math.max(2, (t / max) * 100)}%` }}>
                  <div className="bg-primary/30" style={{ height: t ? `${(m.direct / t) * 100}%` : '0%' }} />
                  <div className="bg-primary" style={{ height: t ? `${(m.partner / t) * 100}%` : '0%' }} />
                </div>
                <span className="text-[11px] text-gyment-muted">{label(m.month)}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="g-card !rounded-[22px] overflow-hidden">
        <div className="px-4 h-12 flex items-center text-[15px] font-semibold text-gyment-text border-b border-gyment-text/[0.06]">Top partners</div>
        {data.top.length === 0 ? (
          <p className="m-0 py-10 text-center text-[13.5px] text-gyment-muted">No active partners yet.</p>
        ) : (
          <div className="divide-y divide-gyment-text/[0.06]">
            {data.top.map((d, i) => (
              <Link key={d.id} href={`/super-admin/dealers/${d.id}`} className="flex items-center gap-3 px-4 py-3 !text-gyment-text hover:bg-gyment-text/[0.02]">
                <span className={`w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold ${i === 0 ? 'bg-amber-400/20 text-amber-700' : i === 1 ? 'bg-slate-400/20 text-slate-600' : i === 2 ? 'bg-orange-400/20 text-orange-700' : 'bg-gyment-text/[0.05] text-gyment-muted'}`}>{i + 1}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-semibold truncate">{d.name}</span>
                  <span className="block text-[12px] text-gyment-muted">{d.code} · {d.city} · {d.gyms} gym{d.gyms === 1 ? '' : 's'}</span>
                </span>
                <span className="text-right">
                  <span className="block text-[14px] font-bold tabular-nums">{inr(d.revenue)}</span>
                  <span className="block text-[11.5px] text-gyment-muted">{inr(d.commission)} commission</span>
                </span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** One click: a demo gym with sample data and its own login, set as the demo. */
function DemoGymButton({ onCreated }: { onCreated: (id: string) => void }) {
  const { message, modal } = App.useApp();
  const [busy, setBusy] = useState(false);
  const create = () =>
    modal.confirm({
      title: 'Create the demo gym?',
      content: 'A new gym “Gyment Demo Gym” with sample members, plans, payments and check-ins, and its own login. Partners open it read-only. It takes a few seconds.',
      okText: 'Create demo gym',
      centered: true,
      onOk: async () => {
        setBusy(true);
        try {
          const r = await dealersApi.createDemoGym();
          if (r.data) onCreated(r.data.gymId);
          message.success('Demo gym is ready');
        } catch (e) {
          message.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      },
    });
  return (
    <button type="button" onClick={create} disabled={busy} className="mt-2 h-10 px-4 rounded-xl bg-primary/10 text-primary-dark dark:text-primary text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60">
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <MonitorPlay className="w-4 h-4" />} Create a demo gym with sample data
    </button>
  );
}
