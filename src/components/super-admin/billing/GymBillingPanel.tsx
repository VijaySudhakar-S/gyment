'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { App, Dropdown } from 'antd';
import type { MenuProps } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Ban, ChevronDown, FileText, Gift, IndianRupee, MoreHorizontal, Receipt, RefreshCw, Trash2, Wallet } from 'lucide-react';
import { subscriptionsApi } from '@/lib/api/superadmin/subscriptions.api';
import type { GymBillingData, GymInvoice } from '@/types/subscription';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { ModalShell, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { METHOD_META, PaidBar, PaymentFlag, fmtDate, fmtMoney } from './BillingKit';
import { RecordPaymentModal } from './RecordPaymentModal';
import { InvoiceModal } from './InvoiceModal';
import { ReasonModal } from './ReasonModal';
import type { GymBillingPanelProps } from '@/types/modals';


/** Billing history for one gym: totals, each invoice and its payments. */
export function GymBillingPanel({ gymId, gymName, refreshKey = 0, onRenew, hideRenew = false, onChanged }: GymBillingPanelProps) {
  const { message } = App.useApp();
  const [data, setData] = useState<GymBillingData | null>(null);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [paying, setPaying] = useState<GymInvoice | null>(null);
  const [viewing, setViewing] = useState<string | null>(null);
  const [waiving, setWaiving] = useState<GymInvoice | null>(null);
  const [deleting, setDeleting] = useState<GymInvoice | null>(null);
  const [cancelling, setCancelling] = useState<GymInvoice | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const r = await subscriptionsApi.getGymBilling(gymId);
      if (r.status && r.data) setData(r.data);
    } catch (e: any) {
      message.error(e?.message || 'Could not load billing');
    } finally {
      setLoading(false);
    }
  }, [gymId, message]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  const changed = () => {
    load();
    onChanged?.();
  };

  const doDelete = async () => {
    if (!deleting) return;
    try {
      setBusy(true);
      await subscriptionsApi.delete(deleting.id);
      message.success('Record deleted');
      setDeleting(null);
      changed();
    } catch (e: any) {
      message.error(e?.message || 'Could not delete');
    } finally {
      setBusy(false);
    }
  };

  const invoices = data?.invoices ?? [];
  const nextDue = invoices.filter((i) => i.amountDue > 0 && i.status !== 'CANCELLED').sort((a, b) => (a.dueDate ?? a.startDate).localeCompare(b.dueDate ?? b.startDate))[0];

  const menu = (inv: GymInvoice): MenuProps['items'] => [
    { key: 'view', icon: <FileText className="w-4 h-4" />, label: 'View / print invoice', onClick: () => setViewing(inv.id) },
    ...(inv.amountDue > 0 && inv.status !== 'CANCELLED'
      ? [
          { key: 'pay', icon: <Receipt className="w-4 h-4" />, label: 'Record payment', onClick: () => setPaying(inv) },
          { key: 'waive', icon: <Gift className="w-4 h-4" />, label: 'Waive balance', onClick: () => setWaiving(inv) },
        ]
      : []),
    ...(['ACTIVE', 'TRIAL', 'PAST_DUE'].includes(inv.status)
      ? [{ type: 'divider' as const }, { key: 'cancel', danger: true, icon: <Ban className="w-4 h-4" />, label: 'Cancel period', onClick: () => setCancelling(inv) }]
      : []),
    ...(inv.payments.length === 0
      ? [{ type: 'divider' as const }, { key: 'del', danger: true, icon: <Trash2 className="w-4 h-4" />, label: 'Delete record', onClick: () => setDeleting(inv) }]
      : []),
  ];

  return (
    <section className="g-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Billing</h3>
          <p className="m-0 text-[12.5px] text-gyment-muted">Every billing period is an invoice. Payments are recorded against it.</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={load} aria-label="Refresh" className="g-glass w-9 h-9 rounded-full border flex items-center justify-center text-gyment-muted hover:text-primary-dark cursor-pointer">
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          {nextDue ? (
            <button type="button" onClick={() => setPaying(nextDue)} className="h-9 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
              <IndianRupee className="w-4 h-4" /> Record payment
            </button>
          ) : hideRenew ? null : (
            <button type="button" onClick={onRenew} className="h-9 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors">
              <RefreshCw className="w-4 h-4" /> Renew
            </button>
          )}
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {[
          { icon: IndianRupee, l: 'Collected (all time)', v: data ? fmtMoney(data.totals.collected) : '—', cls: 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary' },
          { icon: Wallet, l: 'Outstanding', v: data ? fmtMoney(data.totals.outstanding) : '—', cls: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300' },
          {
            icon: Receipt,
            l: nextDue ? `Next due · ${nextDue.invoiceNo ?? ''}` : 'Next due',
            v: nextDue ? fmtDate(nextDue.dueDate ?? nextDue.startDate) : 'Nothing due',
            cls: 'bg-gyment-bg text-gyment-text dark:bg-white/[0.06] dark:text-white',
          },
        ].map((t) => (
          <div key={t.l} className="rounded-2xl border border-primary/10 bg-white/50 dark:bg-white/[0.03] p-3 flex items-center gap-3 min-w-0">
            <span className={`w-9 h-9 shrink-0 rounded-xl flex items-center justify-center ${t.cls}`}>
              <t.icon className="w-4 h-4" />
            </span>
            <span className="min-w-0">
              <span className="block text-[17px] font-semibold text-gyment-text tabular-nums truncate">{t.v}</span>
              <span className="block text-[12px] text-gyment-muted truncate">{t.l}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 space-y-2">
        {loading && !data ? (
          Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-[72px] rounded-2xl bg-primary/5 animate-pulse" />)
        ) : invoices.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-primary/25 py-8 text-center text-[13px] text-gyment-muted">No billing periods yet. Renew to create the first invoice.</div>
        ) : (
          invoices.map((inv, i) => {
            const open = expanded === inv.id;
            const free = inv.price <= 0 || inv.paymentStatus === 'WAIVED';
            return (
              <motion.div
                key={inv.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.03 }}
                className={`rounded-2xl border transition-colors ${open ? 'border-primary/35 bg-white/70 dark:bg-white/[0.04]' : 'border-primary/12 bg-white/45 dark:bg-white/[0.02]'}`}
              >
                <div className="flex items-center gap-3 px-3.5 py-3">
                  <button type="button" onClick={() => setExpanded(open ? null : inv.id)} className="flex-1 min-w-0 grid grid-cols-[1fr_auto] md:grid-cols-[1.3fr_1fr_1.2fr_auto] items-center gap-x-4 gap-y-1 text-left cursor-pointer">
                    <span className="min-w-0">
                      <span className="block text-[13.5px] font-semibold text-gyment-text truncate">
                        {inv.planName} <span className="font-normal text-gyment-muted">· {inv.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'}</span>
                      </span>
                      <span className="block text-[12px] text-gyment-muted truncate">
                        {inv.invoiceNo ?? (inv.paymentStatus === 'WAIVED' ? inv.waivedReason ?? 'Waived' : 'No invoice')}
                      </span>
                    </span>
                    <span className="hidden md:block text-[12.5px] text-gyment-text whitespace-nowrap">
                      {fmtDate(inv.startDate, false)} – {fmtDate(inv.renewalDate)}
                    </span>
                    <span className="hidden md:block min-w-[140px]">
                      <span className="flex items-baseline justify-between text-[12.5px] tabular-nums">
                        <span className="font-semibold text-gyment-text">{fmtMoney(inv.price)}</span>
                        {!free && inv.amountDue > 0 && <span className="text-gyment-muted">{fmtMoney(inv.amountDue)} due</span>}
                      </span>
                      {!free && <span className="block mt-1"><PaidBar paid={inv.amountPaid} total={inv.price} /></span>}
                    </span>
                    <span className="flex items-center gap-1.5 justify-end">
                      <PaymentFlag flag={inv.flag} />
                      <span className="hidden sm:inline-flex"><StatusBadge status={inv.status} /></span>
                      <ChevronDown className={`w-4 h-4 text-gyment-muted transition-transform ${open ? 'rotate-180' : ''}`} />
                    </span>
                  </button>
                  <Dropdown menu={{ items: menu(inv) }} trigger={['click']} placement="bottomRight">
                    <button type="button" aria-label="Invoice actions" className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-gyment-muted hover:text-primary-dark hover:bg-primary/10 cursor-pointer">
                      <MoreHorizontal className="w-4 h-4" />
                    </button>
                  </Dropdown>
                </div>

                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.22 }} className="overflow-hidden">
                      <div className="px-3.5 pb-3.5 border-t border-primary/10">
                        <div className="md:hidden pt-3 text-[12.5px] text-gyment-muted">
                          {fmtDate(inv.startDate)} – {fmtDate(inv.renewalDate)} · {fmtMoney(inv.price)}
                          {inv.amountDue > 0 ? ` · ${fmtMoney(inv.amountDue)} due` : ''}
                        </div>
                        {inv.payments.length === 0 ? (
                          <p className="m-0 pt-3 text-[12.5px] text-gyment-muted">No payments recorded.</p>
                        ) : (
                          <ul className="m-0 p-0 pt-2 list-none divide-y divide-primary/10">
                            {inv.payments.map((p) => {
                              const Icon = METHOD_META[p.method]?.icon ?? Receipt;
                              const voided = p.status !== 'CAPTURED';
                              return (
                                <li key={p.id} className={`py-2 flex items-center gap-3 text-[12.5px] ${voided ? 'opacity-60' : ''}`}>
                                  <Icon className="w-4 h-4 text-primary-dark dark:text-primary shrink-0" />
                                  <span className={`font-semibold text-gyment-text tabular-nums ${voided ? 'line-through' : ''}`}>{fmtMoney(p.amount)}</span>
                                  <span className="text-gyment-muted truncate">
                                    {METHOD_META[p.method]?.label} · {fmtDate(p.paidAt)} · {p.receiptNo}
                                    {p.reference ? ` · ${p.reference}` : ''}
                                    {voided && p.voidedReason ? ` · voided: ${p.voidedReason}` : ''}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button type="button" onClick={() => setViewing(inv.id)} className="g-glass h-8 px-3 rounded-full border text-[12px] font-semibold text-gyment-text inline-flex items-center gap-1.5 cursor-pointer hover:border-primary/40">
                            <FileText className="w-3.5 h-3.5" /> Invoice
                          </button>
                          {inv.amountDue > 0 && inv.status !== 'CANCELLED' && (
                            <button type="button" onClick={() => setPaying(inv)} className="h-8 px-3 rounded-full bg-primary text-white text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer hover:bg-primary-dark">
                              <IndianRupee className="w-3.5 h-3.5" /> Record payment
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
          })
        )}
      </div>

      <RecordPaymentModal open={!!paying} onClose={() => setPaying(null)} invoice={paying ? { ...paying, gymName } : null} onSuccess={changed} />
      <InvoiceModal open={!!viewing} onClose={() => setViewing(null)} subscriptionId={viewing} onChanged={changed} />
      <ReasonModal
        open={!!waiving}
        onClose={() => setWaiving(null)}
        kind="waive"
        title="Waive this invoice?"
        subtitle={waiving ? `${gymName} · ${waiving.invoiceNo ?? ''}` : undefined}
        summary={waiving && <p className="m-0">Write off <b>{fmtMoney(waiving.amountDue)}</b> still owed.</p>}
        onConfirm={async (reason) => {
          await subscriptionsApi.waiveInvoice(waiving!.id, reason);
          message.success('Invoice waived');
          changed();
        }}
      />
      <ReasonModal
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        kind="cancel"
        title="Cancel this period?"
        subtitle={cancelling ? `${gymName} · ${cancelling.planName} · ${fmtDate(cancelling.startDate, false)} – ${fmtDate(cancelling.renewalDate)}` : undefined}
        summary={cancelling && (cancelling.amountDue > 0 ? <p className="m-0">Drops <b>{fmtMoney(cancelling.amountDue)}</b> unpaid from Outstanding.</p> : <p className="m-0">Ends this period now.</p>)}
        onConfirm={async (reason) => {
          const r = await subscriptionsApi.cancel(cancelling!.id, reason);
          message.success(r.message || 'Cancelled');
          changed();
        }}
      />
      <ModalShell
        open={!!deleting}
        onClose={() => setDeleting(null)}
        width={440}
        title="Delete this record?"
        subtitle={deleting ? `${deleting.planName} · ${fmtDate(deleting.startDate)} – ${fmtDate(deleting.renewalDate)}` : undefined}
        footer={
          <>
            <button type="button" onClick={() => setDeleting(null)} className={modalCancelBtn} disabled={busy}>Keep it</button>
            <button type="button" onClick={doDelete} disabled={busy} className={`${modalPrimaryBtn} !bg-danger hover:!bg-danger/90`}>
              {busy ? 'Deleting…' : 'Delete record'}
            </button>
          </>
        }
      >
        <p className="m-0 text-[13.5px] text-gyment-text leading-relaxed">
          Use this only for records created by mistake. It has no payments, so nothing financial is lost. If it was the gym’s only live period, the gym will be suspended.
        </p>
      </ModalShell>
    </section>
  );
}
