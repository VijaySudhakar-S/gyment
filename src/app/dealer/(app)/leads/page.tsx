'use client';

import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { App } from 'antd';
import { AlertCircle, CalendarClock, MonitorPlay, NotebookPen, Pencil, Plus, Trash2, X } from 'lucide-react';
import { Empty, MHeader, Rise, Stagger, fmtDay, istDay } from '@/components/member/MemberKit';
import { dealerApi } from '@/lib/api/dealer/dealer.api';
import type { DealerLeadRow, DealerLeadStatusT } from '@/types/dealer';

const STATUS: { key: DealerLeadStatusT; label: string; cls: string }[] = [
  { key: 'VISITED', label: 'Visited', cls: 'bg-sky-500/10 text-sky-700 dark:text-sky-400' },
  { key: 'FOLLOW_UP', label: 'Call back', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-400' },
  { key: 'SIGNED_UP', label: 'Signed up', cls: 'bg-[#2fae68]/12 text-[#1f8954] dark:text-[#4ade80]' },
  { key: 'NOT_INTERESTED', label: 'Not interested', cls: 'bg-gyment-text/[0.07] text-gyment-muted' },
];
const look = (s: DealerLeadStatusT) => STATUS.find((x) => x.key === s)!;
type Draft = { id?: string; gymName: string; ownerName: string; phone: string; area: string; status: DealerLeadStatusT; note: string; followUpOn: string };
const blank: Draft = { gymName: '', ownerName: '', phone: '', area: '', status: 'VISITED', note: '', followUpOn: '' };
const input = 'w-full h-11 px-3.5 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[14.5px] text-gyment-text outline-none focus:border-primary';

/** A partner's own notebook of gyms they visited, with call-back dates. */
export default function DealerLeadsPage() {
  const { message, modal } = App.useApp();
  const [rows, setRows] = useState<DealerLeadRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    dealerApi.leads().then(setRows).catch((e) => setError((e as Error).message));
  }, []);

  const save = async () => {
    if (!draft) return;
    setBusy(true);
    try {
      const saved = await dealerApi.saveLead({ ...draft, followUpOn: draft.followUpOn || null }, draft.id);
      setRows((r) => (draft.id ? (r ?? []).map((x) => (x.id === saved.id ? saved : x)) : [saved, ...(r ?? [])]));
      setDraft(null);
      message.success('Saved');
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const remove = (l: DealerLeadRow) =>
    modal.confirm({
      title: `Remove ${l.gymName}?`,
      okText: 'Remove',
      okType: 'danger',
      centered: true,
      onOk: async () => {
        await dealerApi.deleteLead(l.id);
        setRows((r) => (r ?? []).filter((x) => x.id !== l.id));
      },
    });

  if (error) return <Empty icon={AlertCircle} title="Couldn’t load your leads" hint={error} />;
  if (!rows) return <div className="space-y-3 animate-pulse">{[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-[20px] bg-gyment-text/[0.05]" />)}</div>;

  const today = istDay(new Date());
  const due = rows.filter((r) => r.status === 'FOLLOW_UP' && r.followUpOn && istDay(new Date(r.followUpOn)) <= today).length;
  return (
    <Stagger className="space-y-4">
      <Rise>
        <MHeader
          title="Leads"
          subtitle={due ? `${due} call${due === 1 ? '' : 's'} due today` : 'Gyms you visited, so you never forget a follow-up.'}
          action={
            <button type="button" onClick={() => setDraft({ ...blank })} className="h-10 px-4 rounded-full bg-primary text-white text-[13.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4" /> Add
            </button>
          }
        />
      </Rise>
      <AnimatePresence>
        {draft && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="rounded-[22px] bg-white dark:bg-white/[0.05] border border-primary/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[15px] font-semibold text-gyment-text">{draft.id ? 'Edit lead' : 'New lead'}</span>
                <button type="button" aria-label="Close" onClick={() => setDraft(null)} className="w-8 h-8 rounded-full hover:bg-gyment-text/[0.06] flex items-center justify-center cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
              <input className={input} autoFocus placeholder="Gym name" value={draft.gymName} onChange={(e) => setDraft({ ...draft, gymName: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input className={input} placeholder="Owner name" value={draft.ownerName} onChange={(e) => setDraft({ ...draft, ownerName: e.target.value })} />
                <input className={input} placeholder="Mobile" inputMode="tel" value={draft.phone} onChange={(e) => setDraft({ ...draft, phone: e.target.value })} />
              </div>
              <input className={input} placeholder="Area" value={draft.area} onChange={(e) => setDraft({ ...draft, area: e.target.value })} />
              <div className="flex flex-wrap gap-1.5">
                {STATUS.map((s) => (
                  <button key={s.key} type="button" onClick={() => setDraft({ ...draft, status: s.key })} className={`h-8 px-3 rounded-full text-[12.5px] font-semibold cursor-pointer border ${draft.status === s.key ? `${s.cls} border-transparent ring-2 ring-primary/40` : 'border-gyment-text/10 text-gyment-muted'}`}>{s.label}</button>
                ))}
              </div>
              {draft.status === 'FOLLOW_UP' && (
                <label className="block">
                  <span className="text-[12.5px] text-gyment-muted">Call back on</span>
                  <input type="date" className={`${input} mt-1`} min={today} value={draft.followUpOn} onChange={(e) => setDraft({ ...draft, followUpOn: e.target.value })} />
                </label>
              )}
              <textarea className={`${input} h-20 py-2.5 resize-none`} placeholder="Notes (what they said, how many members…)" value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} />
              <button type="button" disabled={busy || draft.gymName.trim().length < 2} onClick={save} className="w-full h-11 rounded-xl bg-primary text-white text-[14px] font-semibold cursor-pointer disabled:opacity-50">Save</button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {rows.length === 0 && !draft ? (
        <Rise><Empty icon={NotebookPen} title="No leads yet" hint="Visited a gym? Add it here with a call-back date." /></Rise>
      ) : (
        <div className="space-y-2.5">
          {rows.map((l) => {
            const overdue = l.status === 'FOLLOW_UP' && l.followUpOn && istDay(new Date(l.followUpOn)) <= today;
            return (
              <div key={l.id} className={`rounded-[20px] bg-white dark:bg-white/[0.05] border p-4 ${overdue ? 'border-amber-500/40' : 'border-gyment-text/[0.06]'}`}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[14.5px] font-semibold text-gyment-text truncate">{l.gymName}</span>
                      <span className={`shrink-0 h-6 px-2 rounded-full text-[11px] font-semibold inline-flex items-center ${look(l.status).cls}`}>{look(l.status).label}</span>
                      {l.note?.includes('Saw the demo') && <span className="shrink-0 h-6 px-2 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-400 text-[11px] font-semibold inline-flex items-center gap-1"><MonitorPlay className="w-3 h-3" /> Saw demo</span>}
                    </div>
                    <div className="text-[12.5px] text-gyment-muted truncate">{[l.ownerName, l.area].filter(Boolean).join(' · ') || '—'}</div>
                    {l.followUpOn && l.status === 'FOLLOW_UP' && (
                      <div className={`mt-1 text-[12.5px] font-medium inline-flex items-center gap-1 ${overdue ? 'text-amber-700 dark:text-amber-400' : 'text-gyment-muted'}`}><CalendarClock className="w-3.5 h-3.5" /> Call back {fmtDay(l.followUpOn)}</div>
                    )}
                    {l.note && <p className="m-0 mt-1.5 text-[13px] text-gyment-text/80 line-clamp-2">{l.note}</p>}
                  </div>
                  <button type="button" aria-label="Edit" onClick={() => setDraft({ id: l.id, gymName: l.gymName, ownerName: l.ownerName ?? '', phone: l.phone ?? '', area: l.area ?? '', status: l.status, note: l.note ?? '', followUpOn: l.followUpOn ? istDay(new Date(l.followUpOn)) : '' })} className="w-8 h-8 rounded-full text-gyment-muted hover:text-primary hover:bg-primary/10 flex items-center justify-center cursor-pointer"><Pencil className="w-4 h-4" /></button>
                  <button type="button" aria-label="Remove" onClick={() => remove(l)} className="w-8 h-8 rounded-full text-gyment-muted hover:text-red-600 hover:bg-red-500/10 flex items-center justify-center cursor-pointer"><Trash2 className="w-4 h-4" /></button>
                </div>
                {l.phone && (
                  <div className="mt-2.5 flex gap-2">
                    <a href={`https://wa.me/91${l.phone.slice(-10)}`} target="_blank" rel="noreferrer" className="flex-1 h-9 rounded-xl bg-[#25D366]/12 !text-[#128c4a] text-[13px] font-semibold inline-flex items-center justify-center">WhatsApp</a>
                    <a href={`tel:${l.phone}`} className="flex-1 h-9 rounded-xl bg-primary/10 !text-primary-dark dark:!text-primary text-[13px] font-semibold inline-flex items-center justify-center">Call</a>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </Stagger>
  );
}
