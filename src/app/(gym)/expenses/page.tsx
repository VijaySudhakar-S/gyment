'use client';

import React, { useState } from 'react';
import { App, DatePicker } from 'antd';
import dayjs from 'dayjs';
import { motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, Copy, Pencil, Plus, Trash2, Wallet } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { EmptyState, PillButton, RowActions } from '@/components/gym-admin/shared/list/ListKit';
import { RowsSkeleton } from '@/components/gym-admin/shared/Skeletons';
import { ExpenseModal } from '@/components/gym-admin/expenses/ExpenseModal';
import { CATEGORY_COLOR, CATEGORY_ICON } from '@/components/gym-admin/expenses/categoryIcons';
import { CountUp } from '@/components/shared/CountUp';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { useApi } from '@/hooks/useApi';
import { useGymRole } from '@/hooks/useGymRole';
import { ListPagination } from '@/components/gym-admin/shared/list/ListKit';
import { expensesApi } from '@/lib/api/gymadmin/expenses.api';
import { fmtDate, fmtMoney } from '@/lib/formatters';
import type { ExpenseRow } from '@/types/expenses';

const nowMonth = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()).slice(0, 7);
const shift = (m: string, by: number) => {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 + by, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
};
const METHOD: Record<string, string> = { CASH: 'Cash', UPI: 'UPI', CARD: 'Card', BANK_TRANSFER: 'Bank' };

/** Expenses & profit: what went out this month, and what the gym actually made. Owner only. */
export default function ExpensesPage() {
  const { message, modal } = App.useApp();
  const { isAdmin, role } = useGymRole();
  const [month, setMonth] = useState(nowMonth);
  const [page, setPage] = useState(1);
  const goMonth = (v: string | ((m: string) => string)) => { setPage(1); setMonth(v); };
  const api = useApi(() => expensesApi.month(month, page), [month, page]);
  const d = api.data;
  const [edit, setEdit] = useState<{ open: boolean; row: ExpenseRow | null }>({ open: false, row: null });
  const isNow = month === nowMonth();
  const open = (row: ExpenseRow | null = null) => setEdit({ open: true, row });

  if (role && !isAdmin) {
    return (
      <>
        <GymAdminTopbar title="Expenses" />
        <main className="px-4 sm:px-6 lg:px-8"><div className="g-card"><EmptyState icon={Wallet} title="Only the gym owner can see this" body="Expenses and profit are private to the owner." /></div></main>
      </>
    );
  }

  const remove = (r: ExpenseRow) =>
    modal.confirm({
      title: `Delete this ${r.category.toLowerCase()} expense?`,
      content: `${fmtMoney(r.amount)} on ${fmtDate(r.date)}. This can’t be undone.`,
      okText: 'Delete',
      okButtonProps: { danger: true },
      centered: true,
      onOk: async () => {
        await expensesApi.remove(r.id);
        message.success('Expense deleted');
        api.reload();
      },
    });

  const copyLast = async () => {
    try {
      const r = await expensesApi.copyLastMonth(month, ['Rent', 'Salaries', 'Internet', 'Water', 'Electricity']);
      message.success(r.message || 'Copied');
      api.reload();
    } catch (e) {
      message.error((e as Error).message || 'Nothing to copy');
    }
  };

  const max = Math.max(1, ...(d?.byCategory.map((c) => c.amount) ?? [1]));
  const profitUp = d ? d.profit >= 0 : true;

  return (
    <>
      <GymAdminTopbar
        title="Expenses & profit"
        subtitle="What went out of the gym, and what you actually made."
        actions={<PillButton icon={Plus} onClick={() => open()}>Add expense</PillButton>}
        fab={[{ icon: Plus, label: 'Add expense', onClick: () => open() }]}
      />
      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        {/* month switcher */}
        <motion.div variants={dashItem} className="flex items-center justify-between gap-3">
          <div className="inline-flex items-center g-card !rounded-full p-1">
            <button type="button" aria-label="Previous month" onClick={() => goMonth((m) => shift(m, -1))} className="w-9 h-9 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05] cursor-pointer"><ChevronLeft className="w-4 h-4" /></button>
            <DatePicker
              picker="month"
              allowClear={false}
              inputReadOnly
              suffixIcon={null}
              variant="borderless"
              format="MMMM YYYY"
              value={dayjs(`${month}-01`)}
              disabledDate={(x) => x.isAfter(dayjs(), 'month')}
              onChange={(x) => x && goMonth(x.format('YYYY-MM'))}
              className="w-[150px] [&_input]:!text-center [&_input]:!text-[14px] [&_input]:!font-semibold [&_input]:!cursor-pointer"
              aria-label="Pick a month"
            />
            <button type="button" aria-label="Next month" disabled={isNow} onClick={() => goMonth((m) => shift(m, 1))} className="w-9 h-9 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-gyment-text/[0.05] cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"><ChevronRight className="w-4 h-4" /></button>
          </div>
          {!isNow && <button type="button" onClick={() => goMonth(nowMonth())} className="text-[13px] font-semibold text-[#1f8954] cursor-pointer">This month</button>}
        </motion.div>

        {/* in / out / profit */}
        <motion.section variants={dashItem} className="g-card p-0 overflow-hidden">
          <div className="grid grid-cols-3 divide-x divide-gyment-text/[0.06]">
            <div className="p-4 sm:p-6">
              <div className="text-[12.5px] sm:text-[13px] text-gyment-muted">Money in</div>
              <div className="mt-1 text-[18px] sm:text-[28px] font-semibold tabular-nums text-gyment-text">{d ? <CountUp to={d.moneyIn} money /> : <span className="g-bone inline-block h-7 w-24" />}</div>
              <div className="text-[11.5px] sm:text-[12.5px] text-gyment-muted">from members</div>
            </div>
            <div className="p-4 sm:p-6">
              <div className="text-[12.5px] sm:text-[13px] text-gyment-muted">Money out</div>
              <div className="mt-1 text-[18px] sm:text-[28px] font-semibold tabular-nums text-orange-600">{d ? <CountUp to={d.moneyOut} money /> : <span className="g-bone inline-block h-7 w-24" />}</div>
              <div className="text-[11.5px] sm:text-[12.5px] text-gyment-muted">{d ? `${d.total} expense${d.total === 1 ? '' : 's'}` : ' '}</div>
            </div>
            <div className={`p-4 sm:p-6 ${profitUp ? 'bg-[#2fae68]/[0.07]' : 'bg-red-500/[0.06]'}`}>
              <div className="text-[12.5px] sm:text-[13px] text-gyment-muted">{profitUp ? 'Profit' : 'Loss'}</div>
              <div className={`mt-1 text-[18px] sm:text-[28px] font-bold tabular-nums ${profitUp ? 'text-[#1f8954] dark:text-[#6fe0a0]' : 'text-red-600'}`}>{d ? <CountUp to={Math.abs(d.profit)} money /> : <span className="g-bone inline-block h-7 w-24" />}</div>
              <div className="text-[11.5px] sm:text-[12.5px] text-gyment-muted truncate">{d ? `${d.last.label.split(' ')[0]}: ${d.last.profit < 0 ? '−' : ''}${fmtMoney(Math.abs(d.last.profit))}` : ' '}</div>
            </div>
          </div>
        </motion.section>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-start">
          {/* list */}
          <motion.section variants={dashItem} className="g-card p-0 overflow-hidden lg:order-1 order-2">
            <div className="px-4 sm:px-6 pt-5 pb-2 flex items-center justify-between gap-3">
              <h2 className="m-0 text-[16px] font-semibold text-gyment-text">All expenses</h2>
            </div>
            {!d ? (
              <RowsSkeleton rows={5} />
            ) : d.items.length ? (
              <>
              <ul className="g-stagger m-0 p-0 list-none divide-y divide-gyment-text/[0.06]">
                {d.items.map((r) => {
                  const Icon = CATEGORY_ICON[r.category] ?? Wallet;
                  return (
                    <li key={r.id} className="px-4 sm:px-6 py-3 flex items-center gap-3">
                      <span className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: `${CATEGORY_COLOR[r.category] ?? '#94a3b8'}1a`, color: CATEGORY_COLOR[r.category] ?? '#94a3b8' }}><Icon className="w-[18px] h-[18px]" /></span>
                      <button type="button" onClick={() => open(r)} className="min-w-0 flex-1 text-left cursor-pointer">
                        <div className="text-[14px] font-medium text-gyment-text truncate">{r.category}{r.paidTo ? ` · ${r.paidTo}` : ''}</div>
                        <div className="text-[12px] text-gyment-muted truncate">{fmtDate(r.date)} · {METHOD[r.method] ?? r.method}{r.note ? ` · ${r.note}` : ''}</div>
                      </button>
                      <span className="text-[15px] font-semibold tabular-nums text-gyment-text shrink-0">{fmtMoney(r.amount)}</span>
                      <RowActions more={[{ key: 'edit', label: 'Edit', icon: <Pencil className="w-4 h-4" />, onClick: () => open(r) }, { key: 'del', label: 'Delete', danger: true, icon: <Trash2 className="w-4 h-4" />, onClick: () => remove(r) }]} />
                    </li>
                  );
                })}
              </ul>
              {d.total > d.pageSize && <ListPagination page={d.page} pageSize={d.pageSize} total={d.total} noun="expenses" onChange={setPage} />}
              </>
            ) : (
              <EmptyState
                icon={Wallet}
                title={`No expenses for ${d.label}`}
                body="Add rent, salaries and bills to see your real profit."
                action={
                  <div className="flex flex-wrap justify-center gap-2">
                    <PillButton icon={Plus} onClick={() => open()}>Add expense</PillButton>
                    <PillButton icon={Copy} variant="ghost" onClick={copyLast}>Copy last month’s fixed bills</PillButton>
                  </div>
                }
              />
            )}
          </motion.section>

          {/* by category */}
          <motion.aside variants={dashItem} className="g-card p-5 sm:p-6 lg:order-2 order-1">
            <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Where it went</h2>
            {!d ? (
              <div className="mt-4 space-y-3">{[0, 1, 2].map((i) => <span key={i} className="g-bone h-8 w-full" />)}</div>
            ) : d.byCategory.length ? (
              <ul className="m-0 mt-4 p-0 list-none space-y-3">
                {d.byCategory.map((c, i) => (
                  <li key={c.category}>
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="text-gyment-text">{c.category}</span>
                      <span className="font-semibold tabular-nums text-gyment-text">{fmtMoney(c.amount)}</span>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-gyment-text/[0.06] overflow-hidden">
                      <motion.span initial={{ width: 0 }} animate={{ width: `${(c.amount / max) * 100}%` }} transition={{ delay: 0.1 + i * 0.05, duration: 0.6 }} className="block h-full rounded-full" style={{ background: CATEGORY_COLOR[c.category] ?? '#94a3b8' }} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="m-0 mt-3 text-[13px] text-gyment-muted">Nothing spent yet this month.</p>
            )}
          </motion.aside>
        </div>
      </motion.main>

      <ExpenseModal open={edit.open} editing={edit.row} onClose={() => setEdit({ open: false, row: null })} onSaved={api.reload} defaultDate={isNow ? undefined : `${month}-01`} />
    </>
  );
}
