'use client';

import React, { useState } from 'react';
import { App, DatePicker } from 'antd';
import dayjs from 'dayjs';
import { Loader2 } from 'lucide-react';
import { ModalShell, Segmented, modalCancelBtn, modalField, modalFieldError, modalLabel, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { expensesApi } from '@/lib/api/gymadmin/expenses.api';
import { EXPENSE_CATEGORIES, type ExpenseRow } from '@/types/expenses';
import { CATEGORY_ICON } from './categoryIcons';

type Method = 'CASH' | 'UPI' | 'CARD' | 'BANK_TRANSFER';
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

/** Add or edit one expense: amount first, then what it was for. */
export function ExpenseModal({ open, onClose, onSaved, editing, defaultDate }: { open: boolean; onClose: () => void; onSaved: () => void; editing: ExpenseRow | null; defaultDate?: string }) {
  const { message } = App.useApp();
  const known = (c?: string) => !!c && (EXPENSE_CATEGORIES as readonly string[]).includes(c);
  const init = () => ({
    amount: editing ? String(editing.amount) : '',
    category: editing ? (known(editing.category) ? editing.category : 'Other') : '',
    other: editing && !known(editing.category) ? editing.category : '',
    date: editing?.date ?? defaultDate ?? today(),
    paidTo: editing?.paidTo ?? '',
    method: (editing?.method as Method) ?? 'CASH',
    note: editing?.note ?? '',
  });
  const [v, setV] = useState(init);
  const [key, setKey] = useState<string | null>(null);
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
    const e: Record<string, string> = {};
    if (!(Number(v.amount) > 0)) e.amount = 'Enter the amount you paid.';
    if (!v.category) e.category = 'Pick what this expense is for.';
    if (v.category === 'Other' && !v.other.trim()) e.other = 'Type what it was for.';
    if (Object.keys(e).length) return setErr(e);
    setSaving(true);
    try {
      const { other, ...rest } = v;
      const body = { ...rest, category: v.category === 'Other' ? other.trim() : v.category, amount: Number(v.amount) };
      const r = editing ? await expensesApi.update(editing.id, body) : await expensesApi.add(body);
      if (r.status) {
        message.success(editing ? 'Expense updated' : 'Expense added');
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

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      title={editing ? 'Edit expense' : 'Add expense'}
      subtitle="Money that went out of the gym — rent, salaries, bills, equipment."
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn}>Cancel</button>
          <button type="button" onClick={save} disabled={saving} className={modalPrimaryBtn}>
            {saving && <Loader2 className="w-4 h-4 animate-spin" />} {editing ? 'Save changes' : 'Add expense'}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <label htmlFor="ex-amount" className={modalLabel}>Amount</label>
          <div className="relative">
            <span className="absolute z-10 pointer-events-none left-4 top-1/2 -translate-y-1/2 text-[22px] font-semibold text-gyment-muted">₹</span>
            <input id="ex-amount" autoFocus inputMode="decimal" value={v.amount} onChange={(e) => set('amount', e.target.value.replace(/[^\d.]/g, ''))} placeholder="0" className={`${modalField} !h-14 !pl-10 !text-[24px] font-semibold tabular-nums ${err.amount ? modalFieldError : ''}`} />
          </div>
          {err.amount && <p className="m-0 mt-1.5 text-[12px] text-danger">{err.amount}</p>}
        </div>

        <div>
          <div className={modalLabel}>What was it for?</div>
          <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
            {EXPENSE_CATEGORIES.map((c) => {
              const Icon = CATEGORY_ICON[c];
              const on = v.category === c;
              return (
                <button key={c} type="button" onClick={() => set('category', c)} aria-pressed={on} className={`h-[68px] rounded-xl border flex flex-col items-center justify-center gap-1.5 text-[12px] font-medium cursor-pointer transition-all active:scale-95 ${on ? 'border-[#1f8954] bg-[#2fae68]/10 text-[#1f8954] dark:text-[#6fe0a0]' : 'border-gyment-text/10 text-gyment-text hover:bg-gyment-text/[0.03]'}`}>
                  <Icon className="w-5 h-5" /> {c}
                </button>
              );
            })}
          </div>
          {err.category && <p className="m-0 mt-1.5 text-[12px] text-danger">{err.category}</p>}
          {v.category === 'Other' && (
            <div className="mt-3">
              <input id="ex-other" autoFocus value={v.other} maxLength={40} onChange={(e) => set('other', e.target.value)} placeholder="What was it for? e.g. Cleaning, Gym music licence" className={`${modalField} ${err.other ? modalFieldError : ''}`} />
              {err.other && <p className="m-0 mt-1.5 text-[12px] text-danger">{err.other}</p>}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="ex-date" className={modalLabel}>Paid on</label>
            <DatePicker id="ex-date" allowClear={false} format="D MMM YYYY" disabledDate={(d) => d.isAfter(dayjs(), 'day')} value={dayjs(v.date)} onChange={(d) => d && set('date', d.format('YYYY-MM-DD'))} className="w-full h-10" />
            {err.date && <p className="m-0 mt-1.5 text-[12px] text-danger">{err.date}</p>}
          </div>
          <div>
            <label htmlFor="ex-to" className={modalLabel}>Paid to <span className="text-gyment-muted font-normal">(optional)</span></label>
            <input id="ex-to" value={v.paidTo} onChange={(e) => set('paidTo', e.target.value)} placeholder="e.g. Suresh " className={modalField} />
          </div>
        </div>

        <div>
          <div className={modalLabel}>Paid by</div>
          <Segmented<Method> id="ex-method" value={v.method} onChange={(m) => set('method', m)} options={[{ value: 'CASH', label: 'Cash' }, { value: 'UPI', label: 'UPI' }, { value: 'CARD', label: 'Card' }, { value: 'BANK_TRANSFER', label: 'Bank' }]} />
        </div>

        <div>
          <label htmlFor="ex-note" className={modalLabel}>Note <span className="text-gyment-muted font-normal">(optional)</span></label>
          <input id="ex-note" value={v.note} onChange={(e) => set('note', e.target.value)} maxLength={300} placeholder="e.g. December rent, new dumbbells" className={modalField} />
        </div>
      </div>
    </ModalShell>
  );
}
