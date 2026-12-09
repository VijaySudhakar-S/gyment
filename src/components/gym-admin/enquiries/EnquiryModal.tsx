'use client';

import React, { useState } from 'react';
import { App, DatePicker } from 'antd';
import dayjs from 'dayjs';
import { Loader2 } from 'lucide-react';
import { ModalShell, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { enquiriesApi } from '@/lib/api/gymadmin/enquiries.api';
import { ENQUIRY_SOURCES, type EnquiryRow } from '@/types/enquiries';

const INTERESTS = ['Weight loss', 'Muscle gain', 'General fitness', 'Personal training', 'Cardio', 'Yoga'];

/** Add or edit an enquiry — name and mobile are enough; the rest is optional. */
export function EnquiryModal({ open, editing, onClose, onSaved }: { open: boolean; editing: EnquiryRow | null; onClose: () => void; onSaved: () => void }) {
  const { message } = App.useApp();
  const init = () => ({
    name: editing?.name ?? '',
    phone: editing?.phone ?? '',
    interest: editing?.interest ?? '',
    source: editing?.source ?? 'Walk-in',
    followUpDate: editing ? editing.followUpDate : dayjs().add(1, 'day').format('YYYY-MM-DD'),
    note: editing?.note ?? '',
  });
  const [v, setV] = useState(init);
  const [key, setKey] = useState('');
  const [err, setErr] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const k = `${open}-${editing?.id ?? 'new'}`;
  if (open && key !== k) {
    setKey(k);
    setV(init());
    setErr({});
  }
  const set = <K extends keyof ReturnType<typeof init>>(f: K, x: ReturnType<typeof init>[K]) => {
    setV((o) => ({ ...o, [f]: x }));
    setErr((e) => ({ ...e, [f]: '' }));
  };

  const save = async () => {
    setSaving(true);
    try {
      const r = editing ? await enquiriesApi.act(editing.id, { action: 'edit', ...v }) : await enquiriesApi.add(v);
      if (r.status) {
        message.success(editing ? 'Saved' : 'Enquiry added');
        onSaved();
        onClose();
      }
    } catch (x) {
      const y = x as { field?: string; message?: string };
      if (y.field) setErr({ [y.field]: y.message ?? '' });
      else message.error(y.message || 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const quick = [
    { label: 'Tomorrow', d: dayjs().add(1, 'day') },
    { label: 'In 3 days', d: dayjs().add(3, 'day') },
    { label: 'Next week', d: dayjs().add(7, 'day') },
  ];

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={editing ? 'Edit enquiry' : 'New enquiry'}
      subtitle="Someone who visited or called but hasn’t joined yet."
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn}>Cancel</button>
          <button type="button" onClick={save} disabled={saving} className={modalPrimaryBtn}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} {editing ? 'Save' : 'Add enquiry'}
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="eq-name" className={modalLabel}>Name</label>
            <input id="eq-name" autoFocus value={v.name} onChange={(e) => set('name', e.target.value)} placeholder="Ravi Kumar" className={`${modalField} ${err.name ? modalFieldError : ''}`} />
            {err.name && <p className="m-0 mt-1.5 text-[12px] text-danger">{err.name}</p>}
          </div>
          <div>
            <label htmlFor="eq-phone" className={modalLabel}>Mobile</label>
            <input id="eq-phone" inputMode="tel" value={v.phone} onChange={(e) => set('phone', e.target.value)} placeholder="98765 43210" className={`${modalField} ${err.phone ? modalFieldError : ''}`} />
            {err.phone && <p className="m-0 mt-1.5 text-[12px] text-danger">{err.phone}</p>}
          </div>
        </div>

        <div>
          <div className={modalLabel}>Looking for <span className="text-gyment-muted font-normal">(optional)</span></div>
          <div className="flex flex-wrap gap-1.5">
            {INTERESTS.map((i) => (
              <button key={i} type="button" onClick={() => set('interest', v.interest === i ? '' : i)} aria-pressed={v.interest === i} className={`h-8 px-3 rounded-full border text-[12.5px] cursor-pointer transition-colors ${v.interest === i ? 'border-[#1f8954] bg-[#2fae68]/10 text-[#1f8954] font-semibold' : 'border-gyment-text/10 text-gyment-text hover:bg-gyment-text/[0.03]'}`}>{i}</button>
            ))}
          </div>
        </div>

        <div>
          <div className={modalLabel}>How did they find you?</div>
          <div className="flex flex-wrap gap-1.5">
            {ENQUIRY_SOURCES.map((s) => (
              <button key={s} type="button" onClick={() => set('source', s)} aria-pressed={v.source === s} className={`h-8 px-3 rounded-full border text-[12.5px] cursor-pointer transition-colors ${v.source === s ? 'border-[#1f8954] bg-[#2fae68]/10 text-[#1f8954] font-semibold' : 'border-gyment-text/10 text-gyment-text hover:bg-gyment-text/[0.03]'}`}>{s}</button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="eq-follow" className={modalLabel}>Call them back on</label>
          <div className="flex flex-wrap items-center gap-2">
            {quick.map((q) => (
              <button key={q.label} type="button" onClick={() => set('followUpDate', q.d.format('YYYY-MM-DD'))} className={`h-9 px-3 rounded-xl border text-[12.5px] cursor-pointer ${v.followUpDate === q.d.format('YYYY-MM-DD') ? 'border-[#1f8954] bg-[#2fae68]/10 text-[#1f8954] font-semibold' : 'border-gyment-text/10 text-gyment-text'}`}>{q.label}</button>
            ))}
            <DatePicker id="eq-follow" format="D MMM" allowClear placeholder="Pick a day" disabledDate={(d) => d.isBefore(dayjs(), 'day')} value={v.followUpDate ? dayjs(v.followUpDate) : null} onChange={(d) => set('followUpDate', d ? d.format('YYYY-MM-DD') : null)} className="h-9 w-[130px]" />
          </div>
        </div>

        <div>
          <label htmlFor="eq-note" className={modalLabel}>Note <span className="text-gyment-muted font-normal">(optional)</span></label>
          <input id="eq-note" value={v.note} onChange={(e) => set('note', e.target.value)} maxLength={500} placeholder="e.g. Wants evening batch, asked about quarterly price" className={modalField} />
        </div>
      </div>
    </ModalShell>
  );
}
