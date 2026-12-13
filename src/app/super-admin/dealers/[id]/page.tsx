'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { App, Modal } from 'antd';
import { motion } from 'framer-motion';
import { ArrowLeft, Ban, Building2, CheckCircle2, FileText, KeyRound, Pencil, Phone, Play, XCircle } from 'lucide-react';
import { useSuperAdmin } from '@/context/SuperAdminContext';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { useApi } from '@/hooks/useApi';
import { dealersApi } from '@/lib/api/superadmin/dealers.api';
import { PayModal, StatusPill, Tabs, WhatsAppIcon, inr, waPartner } from '@/components/super-admin/dealers/DealerKit';
import type { AdminDealerDetail } from '@/types/dealer';

const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const GYM_STATE: Record<string, { label: string; cls: string }> = {
  trial: { label: 'On trial', cls: 'bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  active: { label: 'Paying', cls: 'bg-primary/12 text-primary-dark dark:text-primary' },
  due: { label: 'Payment due', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' },
  expired: { label: 'Stopped', cls: 'bg-gyment-text/[0.07] text-gyment-muted' },
  suspended: { label: 'Suspended', cls: 'bg-red-500/10 text-red-600' },
};
const C_STATE: Record<string, string> = { PENDING: 'Waiting', READY: 'Ready', PAID: 'Paid', REVERSED: 'Cancelled' };

export default function DealerDetailPage() {
  const id = useParams<{ id: string }>()?.id ?? '';
  const { data: d, error, reload } = useApi(() => dealersApi.detail(id), [id]);
  const [tab, setTab] = useState<'gyms' | 'earnings' | 'payouts'>('gyms');
  const [paying, setPaying] = useState(false);

  if (error && !d) return <><Topbar title="Partner" /><p className="m-0 py-16 text-center text-[14px] text-red-600">{error.message}</p></>;
  if (!d) return <><Topbar title="Partner" /><div className="px-4 sm:px-6 lg:px-8 space-y-3 animate-pulse"><div className="h-40 rounded-[22px] bg-gyment-text/[0.05]" /><div className="h-72 rounded-[22px] bg-gyment-text/[0.05]" /></div></>;

  return (
    <>
      <Topbar title={d.name} subtitle={`${d.code} · ${d.city}${d.area ? `, ${d.area}` : ''}`} actions={<Link href="/super-admin/dealers" className="g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold !text-gyment-text inline-flex items-center gap-2"><ArrowLeft className="w-4 h-4" /> <span className="hidden sm:inline">All partners</span></Link>} />
      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-10 space-y-4">
        <motion.div variants={dashItem}><Header d={d} onChange={reload} onPay={() => setPaying(true)} /></motion.div>
        {d.status !== 'PENDING' && (
          <>
            <motion.div variants={dashItem}>
              <Tabs id="dealer-detail" value={tab} onChange={setTab} tabs={[{ value: 'gyms', label: `Gyms (${d.gyms})` }, { value: 'earnings', label: 'Earnings' }, { value: 'payouts', label: `Payouts (${d.payouts.length})` }]} />
            </motion.div>
            <motion.div variants={dashItem}>
              {tab === 'gyms' ? <Gyms d={d} /> : tab === 'earnings' ? <Earnings d={d} /> : <Payouts d={d} />}
            </motion.div>
          </>
        )}
      </motion.main>
      <PayModal
        due={paying ? { dealerId: d.id, name: d.name, phone: d.phone, code: d.code, upiId: d.upiId, pan: d.pan, amount: d.totals.ready, count: d.commissions.filter((c) => c.status === 'READY').length, paidThisYear: 0 } : null}
        onClose={() => setPaying(false)}
        onDone={() => { setPaying(false); reload(); }}
      />
    </>
  );
}

function Header({ d, onChange, onPay }: { d: AdminDealerDetail; onChange: () => void; onPay: () => void }) {
  const { message, modal } = App.useApp();
  const [reasonFor, setReasonFor] = useState<'reject' | 'suspend' | null>(null);
  const [reason, setReason] = useState('');
  const [newPin, setNewPin] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const { refreshUnread } = useSuperAdmin();
  const resetPin = () =>
    modal.confirm({
      title: `Reset ${d.name}’s PIN?`,
      content: 'Their old PIN stops working. You’ll see the new PIN once, to send them on WhatsApp.',
      okText: 'Reset PIN',
      centered: true,
      onOk: async () => {
        try {
          const r = await dealersApi.resetPin(d.id);
          setNewPin(r.data?.pin ?? null);
        } catch (e) {
          message.error((e as Error).message);
        }
      },
    });
  const act = async (action: 'approve' | 'reject' | 'suspend' | 'resume', why?: string) => {
    try {
      await dealersApi.setStatus(d.id, action, why);
      message.success(action === 'approve' ? `${d.name} is now a partner` : action === 'reject' ? 'Application rejected' : action === 'suspend' ? 'Partner paused' : 'Partner active again');
      setReasonFor(null);
      setReason('');
      onChange();
      void refreshUnread(); // Partners menu count + notifications
    } catch (e) {
      message.error((e as Error).message);
    }
  };
  const welcome = `Hi ${d.name.split(' ')[0]}, welcome to the Gyment partner program! 🎉 Log in with your mobile number and PIN: ${typeof window !== 'undefined' ? window.location.origin : ''}/dealer/login — your partner code is ${d.code}.`;
  return (
    <div className="g-card !rounded-[22px] p-5">
      <div className="flex flex-wrap items-start gap-4">
        <span className="w-14 h-14 rounded-2xl app-sidebar-surface text-white text-[22px] font-extrabold flex items-center justify-center">{d.name.charAt(0).toUpperCase()}</span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2"><span className="text-[18px] font-bold text-gyment-text">{d.name}</span><StatusPill s={d.status} />{d.status === 'ACTIVE' && <span className="h-6 px-2.5 rounded-full bg-gyment-text/[0.06] text-[11.5px] font-semibold inline-flex items-center">{d.level}</span>}</div>
          <div className="mt-1 text-[13px] text-gyment-muted">{d.phone}{d.email ? ` · ${d.email}` : ''} · applied {fmt(d.createdAt)}{d.lastSeenAt ? ` · last seen ${fmt(d.lastSeenAt)}` : ''}</div>
          {d.about && <p className="m-0 mt-2 text-[13.5px] text-gyment-text/80 max-w-2xl">“{d.about}”</p>}
          {d.rejectReason && d.status !== 'ACTIVE' && <p className="m-0 mt-2 text-[13px] text-red-600">Reason: {d.rejectReason}</p>}
          <div className="mt-2 text-[12.5px] text-gyment-muted">UPI: <b className="text-gyment-text">{d.upiId ?? '—'}</b> · PAN: <b className="text-gyment-text">{d.pan ?? '—'}</b></div>
          <div className="mt-1 text-[12px] text-gyment-muted">{d.termsAcceptedAt ? <>✓ Accepted partner terms (v{d.termsVersion}) on {fmt(d.termsAcceptedAt)}</> : <span className="text-amber-700 dark:text-amber-400">Applied before the partner terms existed — ask them to read /partner/terms</span>}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={waPartner(d.phone, d.status === 'ACTIVE' ? welcome : `Hi ${d.name.split(' ')[0]}, this is the Gyment team about your partner application.`)} target="_blank" rel="noreferrer" className="h-10 px-3.5 rounded-xl bg-[#25D366]/12 !text-[#128c4a] text-[13.5px] font-semibold inline-flex items-center gap-1.5"><WhatsAppIcon className="w-4 h-4" color="#25D366" /> WhatsApp</a>
          <button type="button" onClick={() => setEditing(true)} className="h-10 px-3.5 rounded-xl bg-gyment-text/[0.05] !text-gyment-text text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"><Pencil className="w-4 h-4" /> Edit</button>
          <a href={`tel:${d.phone}`} className="h-10 px-3.5 rounded-xl bg-gyment-text/[0.05] !text-gyment-text text-[13.5px] font-semibold inline-flex items-center gap-1.5"><Phone className="w-4 h-4" /> Call</a>
          {d.status === 'PENDING' && (
            <>
              <button type="button" onClick={() => setReasonFor('reject')} className="h-10 px-3.5 rounded-xl text-red-600 hover:bg-red-500/10 text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"><XCircle className="w-4 h-4" /> Reject</button>
              <button type="button" onClick={() => modal.confirm({ title: `Approve ${d.name}?`, content: 'They can log in to the partner app and start sharing their link.', okText: 'Approve', centered: true, onOk: () => act('approve') })} className="h-10 px-4 rounded-xl bg-primary text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"><CheckCircle2 className="w-4 h-4" /> Approve</button>
            </>
          )}
          {d.status === 'ACTIVE' && <button type="button" onClick={resetPin} className="h-10 px-3.5 rounded-xl bg-gyment-text/[0.05] !text-gyment-text text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"><KeyRound className="w-4 h-4" /> Reset PIN</button>}
          {d.status === 'ACTIVE' && <button type="button" onClick={() => setReasonFor('suspend')} className="h-10 px-3.5 rounded-xl text-red-600 hover:bg-red-500/10 text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"><Ban className="w-4 h-4" /> Pause</button>}
          {(d.status === 'SUSPENDED' || d.status === 'REJECTED') && <button type="button" onClick={() => act(d.status === 'REJECTED' ? 'approve' : 'resume')} className="h-10 px-4 rounded-xl bg-primary text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"><Play className="w-4 h-4" /> {d.status === 'REJECTED' ? 'Approve' : 'Make active'}</button>}
        </div>
      </div>
      {d.status !== 'PENDING' && (
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2">
          {[
            { l: 'Paying gyms', v: `${d.payingGyms} / ${d.gyms}` },
            { l: 'Total earned', v: inr(d.earned) },
            { l: 'Waiting', v: inr(d.totals.pending) },
            { l: 'Paid out', v: inr(d.totals.paid) },
          ].map((x) => (
            <div key={x.l} className="rounded-2xl bg-gyment-text/[0.03] px-3 py-2.5"><div className="text-[17px] font-bold tabular-nums text-gyment-text">{x.v}</div><div className="text-[12px] text-gyment-muted">{x.l}</div></div>
          ))}
        </div>
      )}
      {d.totals.ready > 0 && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-primary/[0.08] px-4 py-3">
          <span className="text-[14px] text-gyment-text"><b>{inr(d.totals.ready)}</b> ready to pay</span>
          <button type="button" onClick={onPay} className="h-9 px-4 rounded-xl bg-primary text-white text-[13px] font-semibold cursor-pointer">Pay now</button>
        </div>
      )}
      {editing && <EditPartner d={d} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); onChange(); }} />}
      <Modal open={!!newPin} onCancel={() => setNewPin(null)} footer={null} centered title="New PIN">
        <p className="m-0 text-[13px] text-gyment-muted">Send this to {d.name.split(' ')[0]}. It’s shown only once — they can change it in the partner app (Me → Change PIN).</p>
        <div className="mt-3 text-center font-mono text-[34px] font-bold tracking-[0.3em] text-gyment-text">{newPin}</div>
        <a href={waPartner(d.phone, `Hi ${d.name.split(' ')[0]}, your new Gyment partner PIN is ${newPin}. Log in at ${typeof window !== 'undefined' ? window.location.origin : ''}/dealer/login and change it from Me → Change PIN.`)} target="_blank" rel="noreferrer" onClick={() => setTimeout(() => setNewPin(null), 300)} className="mt-4 h-11 w-full rounded-xl bg-[#25D366] !text-white text-[14px] font-semibold inline-flex items-center justify-center gap-2"><WhatsAppIcon className="w-4 h-4" color="#ffffff" /> Send on WhatsApp</a>
      </Modal>
      <Modal open={!!reasonFor} onCancel={() => setReasonFor(null)} centered title={reasonFor === 'reject' ? `Reject ${d.name}?` : `Pause ${d.name}?`} okText={reasonFor === 'reject' ? 'Reject' : 'Pause'} okButtonProps={{ danger: true, disabled: reasonFor === 'suspend' && !reason.trim() }} onOk={() => reasonFor && act(reasonFor, reason)}>
        <p className="m-0 text-[13px] text-gyment-muted">{reasonFor === 'suspend' ? 'They can’t log in and earn nothing new until you make them active again. Their gyms stay linked.' : 'They’ll see this reason when they try to log in.'}</p>
        <textarea autoFocus value={reason} onChange={(e) => setReason(e.target.value)} placeholder={reasonFor === 'suspend' ? 'Reason (required)' : 'Reason (optional)'} className="mt-3 w-full h-20 p-3 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[14px] text-gyment-text outline-none focus:border-primary resize-none" />
      </Modal>
    </div>
  );
}

function Gyms({ d }: { d: AdminDealerDetail }) {
  if (!d.gymsList.length) return <div className="g-card !rounded-[22px] py-12 text-center"><Building2 className="mx-auto w-7 h-7 text-gyment-muted" /><p className="m-0 mt-2 text-[14px] text-gyment-muted">No gyms yet.</p></div>;
  return (
    <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
      {d.gymsList.map((g) => (
        <Link key={g.gymId} href={`/super-admin/gyms/${g.gymId}`} className="flex items-center gap-3 px-4 py-3 !text-gyment-text hover:bg-gyment-text/[0.02]">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2"><span className="text-[14px] font-semibold truncate">{g.name}</span><span className={`h-6 px-2 rounded-full text-[11px] font-semibold inline-flex items-center ${GYM_STATE[g.state].cls}`}>{GYM_STATE[g.state].label}</span></div>
            <div className="text-[12px] text-gyment-muted">{[g.city, g.planName].filter(Boolean).join(' · ')} · linked {fmt(g.linkedAt)}</div>
          </div>
          <div className="text-right"><div className="text-[14px] font-bold tabular-nums">{inr(g.earned)}</div><div className="text-[11px] text-gyment-muted">earned</div></div>
        </Link>
      ))}
    </div>
  );
}

function Earnings({ d }: { d: AdminDealerDetail }) {
  if (!d.commissions.length) return <p className="m-0 py-10 text-center text-[14px] text-gyment-muted">No earnings yet.</p>;
  return (
    <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
      {d.commissions.map((c) => (
        <div key={c.id} className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold text-gyment-text truncate">{c.gymName}</div>
            <div className="text-[12px] text-gyment-muted">{c.amount < 0 ? 'Taken back (refund)' : c.kind === 'BONUS' ? 'First-payment bonus' : `${c.rate}% of ${inr(c.baseAmount)}`} · {fmt(c.createdAt)}</div>
          </div>
          <div className="text-right"><div className={`text-[14px] font-bold tabular-nums ${c.amount < 0 ? 'text-red-600' : 'text-gyment-text'}`}>{inr(c.amount)}</div><div className="text-[11px] text-gyment-muted">{C_STATE[c.status]}</div></div>
        </div>
      ))}
    </div>
  );
}

function Payouts({ d }: { d: AdminDealerDetail }) {
  if (!d.payouts.length) return <p className="m-0 py-10 text-center text-[14px] text-gyment-muted">No payouts yet.</p>;
  return (
    <div className="g-card !rounded-[22px] divide-y divide-gyment-text/[0.06]">
      {d.payouts.map((p) => (
        <div key={p.id} className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1"><div className="text-[14px] font-semibold text-gyment-text">{fmt(p.paidAt)} · {p.method}</div><div className="text-[12px] text-gyment-muted">Ref {p.reference} · {p.count} items{p.tds > 0 ? ` · TDS ${inr(p.tds)}` : ''}</div></div>
          <Link href={`/payout-slip/${p.id}`} className="h-8 px-3 rounded-full bg-primary/10 !text-primary-dark dark:!text-primary text-[12.5px] font-semibold inline-flex items-center gap-1.5"><FileText className="w-3.5 h-3.5" /> Statement</Link>
          <div className="text-[15px] font-bold tabular-nums text-gyment-text">{inr(p.net)}</div>
        </div>
      ))}
    </div>
  );
}

/** Fix a partner's details (typos in name, mobile, UPI, PAN…). */
function EditPartner({ d, onClose, onSaved }: { d: AdminDealerDetail; onClose: () => void; onSaved: () => void }) {
  const { message } = App.useApp();
  const [f, setF] = useState({ name: d.name, phone: d.phone, city: d.city, area: d.area ?? '', email: d.email ?? '', upiId: d.upiId ?? '', pan: d.pan ?? '' });
  const [err, setErr] = useState<{ text: string; field?: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const input = (k: keyof typeof f) => `w-full h-10 px-3 rounded-xl border bg-white/80 dark:bg-white/[0.04] text-[14px] text-gyment-text outline-none focus:border-primary ${err?.field === k ? 'border-red-400' : 'border-gyment-text/10'}`;
  const field = (k: keyof typeof f, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label key={k} className="block">
      <span className="text-[12.5px] text-gyment-muted">{label}</span>
      <input {...extra} className={`${input(k)} mt-1`} value={f[k]} onChange={(e) => { setErr(null); setF({ ...f, [k]: k === 'pan' ? e.target.value.toUpperCase() : e.target.value }); }} />
    </label>
  );
  const save = async () => {
    setBusy(true);
    try {
      await dealersApi.update(d.id, f);
      message.success('Partner details saved');
      onSaved();
    } catch (e) {
      const x = e as Error & { field?: string | null };
      setErr({ text: x.message, field: x.field });
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open onCancel={onClose} centered title={`Edit ${d.name}`} okText="Save" onOk={save} okButtonProps={{ loading: busy }} destroyOnHidden>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2">{field('name', 'Full name')}</div>
        {field('phone', 'Mobile (they log in with it)', { inputMode: 'tel' })}
        {field('email', 'Email', { type: 'email' })}
        {field('city', 'City')}
        {field('area', 'Area')}
        {field('upiId', 'UPI ID')}
        {field('pan', 'PAN', { maxLength: 10 })}
      </div>
      {f.phone.replace(/\D/g, '').slice(-10) !== d.phone && <p className="m-0 mt-3 text-[12.5px] text-amber-700 dark:text-amber-400">Changing the mobile number changes how they log in. Let them know.</p>}
      {err && <p role="alert" className="m-0 mt-3 text-[13px] text-red-600">{err.text}</p>}
    </Modal>
  );
}
