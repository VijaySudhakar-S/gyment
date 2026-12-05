'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { App, Tooltip } from 'antd';
import { motion } from 'framer-motion';
import { Printer, Receipt, Gift, Ban, RotateCw } from 'lucide-react';
import { ModalShell, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { subscriptionsApi, type InvoiceDetail } from '@/lib/api/superadmin/subscriptions.api';
import { settingsApi, type SettingsData } from '@/lib/api/superadmin/settings.api';
import type { SubscriptionPaymentItem } from '@/types/subscription';
import { METHOD_META, PaidBar, PaymentFlag, SummaryRow, fmtDate, fmtMoney } from './BillingKit';
import { RecordPaymentModal } from './RecordPaymentModal';
import { ReasonModal } from './ReasonModal';
import type { InvoiceModalProps } from '@/types/modals';


const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Plain, print-friendly HTML (no app CSS) for the browser's print / Save as PDF. */
function printableHtml(d: InvoiceDetail, cfg: SettingsData | null) {
  const s = d.subscription;
  const biz = cfg?.business;
  const bill = cfg?.billing;
  const name = biz?.platformName || 'Gyment';
  const contact = [biz?.supportEmail, biz?.supportPhone].filter(Boolean).map(esc).join(' · ');
  const howToPay =
    (s.amountDue ?? 0) > 0 && (bill?.upiId || bill?.bankDetails)
      ? `<h3>How to pay</h3><div style="margin-top:8px;line-height:1.7">${bill?.upiId ? `<div><b>UPI:</b> ${esc(bill.upiId)}${bill.payeeName ? ` (${esc(bill.payeeName)})` : ''}</div>` : ''}${bill?.bankDetails ? `<div style="white-space:pre-line"><b>Bank transfer:</b><br>${esc(bill.bankDetails)}</div>` : ''}<div class="muted">Please mention ${esc(s.invoiceNo ?? 'the invoice number')} in the payment note.</div></div>`
      : '';
  const rows = d.payments
    .map(
      (p) => `<tr class="${p.status !== 'CAPTURED' ? 'void' : ''}"><td>${esc(fmtDate(p.paidAt))}</td><td>${esc(p.receiptNo)}</td><td>${esc(METHOD_META[p.method]?.label ?? p.method)}${p.reference ? ` · ${esc(p.reference)}` : ''}</td><td class="r">${esc(fmtMoney(p.amount))}${p.status !== 'CAPTURED' ? ' (voided)' : ''}</td></tr>`,
    )
    .join('');
  const status = s.paymentStatus === 'PAID' ? 'PAID' : s.paymentStatus === 'WAIVED' ? 'WAIVED' : s.paymentStatus === 'PARTIAL' ? 'PART PAID' : 'DUE';
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(s.invoiceNo ?? 'Invoice')}</title><style>
  *{box-sizing:border-box}body{font-family:-apple-system,Segoe UI,Roboto,Arial,sans-serif;color:#14221a;margin:40px;font-size:13px}
  h1{font-size:22px;margin:0;color:#1f8954}.top{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #2fae68;padding-bottom:16px}
  .muted{color:#6b7a72}.stamp{display:inline-block;border:2px solid ${status === 'DUE' ? '#c5432e' : '#2fae68'};color:${status === 'DUE' ? '#c5432e' : '#1f8954'};padding:4px 12px;border-radius:6px;font-weight:700;letter-spacing:.08em;margin-top:8px}
  .grid{display:flex;gap:40px;margin:24px 0}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{text-align:left;padding:9px 8px;border-bottom:1px solid #e3ebe6}
  th{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:#6b7a72}.r{text-align:right}.tot td{border:0;padding:4px 8px}.tot .big td{font-size:16px;font-weight:700;border-top:2px solid #14221a;padding-top:10px}
  tr.void td{color:#9aa6a0;text-decoration:line-through}h3{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:#6b7a72;margin:28px 0 0}
  </style></head><body>
  <div class="top"><div><h1>${esc(name)}</h1><div class="muted">${contact || 'Gym management software'}</div></div>
  <div style="text-align:right"><div style="font-size:18px;font-weight:700">Invoice</div><div>${esc(s.invoiceNo ?? '—')}</div><div class="muted">Due ${esc(fmtDate(s.dueDate ?? s.startDate))}</div><div class="stamp">${status}</div></div></div>
  <div class="grid"><div><div class="muted">Billed to</div><div style="font-weight:600;font-size:15px">${esc(s.gymName)}</div><div class="muted">${esc(s.gymCode)}</div></div>
  <div><div class="muted">Service period</div><div style="font-weight:600">${esc(fmtDate(s.startDate))} – ${esc(fmtDate(s.renewalDate))}</div></div></div>
  <table><thead><tr><th>Description</th><th class="r">Amount</th></tr></thead><tbody>
  <tr><td>${esc(s.planName)} plan — ${s.billingCycle === 'YEARLY' ? 'yearly' : 'monthly'} subscription</td><td class="r">${esc(fmtMoney(s.price))}</td></tr></tbody></table>
  <table class="tot" style="width:280px;margin-left:auto"><tbody>
  <tr><td class="muted">Total</td><td class="r">${esc(fmtMoney(s.price))}</td></tr>
  <tr><td class="muted">Paid</td><td class="r">${esc(fmtMoney(s.amountPaid))}</td></tr>
  ${s.paymentStatus === 'WAIVED' ? `<tr><td class="muted">Waived</td><td class="r">${esc(s.waivedReason ?? '')}</td></tr>` : ''}
  <tr class="big"><td>Balance due</td><td class="r">${esc(fmtMoney(s.amountDue))}</td></tr></tbody></table>
  ${d.payments.length ? `<h3>Payments</h3><table><thead><tr><th>Date</th><th>Receipt</th><th>Method</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>` : ''}
  ${howToPay}
  <p class="muted" style="margin-top:40px;font-size:11px">This is a computer-generated invoice.${contact ? ` Questions? ${contact}` : ''}</p>
  <script>window.onload=function(){window.print()}</script></body></html>`;
}

export function InvoiceModal({ open, onClose, subscriptionId, onChanged }: InvoiceModalProps) {
  const { message } = App.useApp();
  const [data, setData] = useState<InvoiceDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [waiveOpen, setWaiveOpen] = useState(false);
  const [voiding, setVoiding] = useState<SubscriptionPaymentItem | null>(null);

  const load = useCallback(async () => {
    if (!subscriptionId) return;
    try {
      setLoading(true);
      const r = await subscriptionsApi.getInvoice(subscriptionId);
      if (r.status && r.data) setData(r.data);
    } catch (e: any) {
      message.error(e?.message || 'Could not load invoice');
    } finally {
      setLoading(false);
    }
  }, [subscriptionId, message]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const close = () => {
    setData(null);
    onClose();
  };

  const changed = () => {
    load();
    onChanged?.();
  };

  const print = async () => {
    if (!data) return;
    // open first (synchronously) so pop-up blockers allow it, then fill it once business details load
    const w = window.open('', '_blank', 'width=820,height=1000');
    if (!w) {
      message.warning('Allow pop-ups to print the invoice');
      return;
    }
    w.document.write('<p style="font-family:sans-serif;padding:40px;color:#6b7a72">Preparing invoice…</p>');
    const cfg = await settingsApi
      .get()
      .then((r) => (r.status && r.data ? r.data : null))
      .catch(() => null);
    w.document.open();
    w.document.write(printableHtml(data, cfg));
    w.document.close();
  };

  const s = data?.subscription;
  const canPay = !!s && (s.amountDue ?? 0) > 0 && s.status !== 'CANCELLED';
  const canWaive = canPay;

  return (
    <>
      <ModalShell
        open={open}
        onClose={close}
        width={620}
        title={s?.invoiceNo ? `Invoice ${s.invoiceNo}` : 'Invoice'}
        subtitle={s ? `${s.gymName} · ${s.gymCode}` : 'Loading…'}
        footer={
          <>
            <button type="button" onClick={print} disabled={!data} className={`${modalCancelBtn} inline-flex items-center gap-2`}>
              <Printer className="w-4 h-4" /> Print / PDF
            </button>
            {canWaive && (
              <button type="button" onClick={() => setWaiveOpen(true)} className={`${modalCancelBtn} inline-flex items-center gap-2`}>
                <Gift className="w-4 h-4" /> Waive
              </button>
            )}
            {canPay && (
              <button type="button" onClick={() => setPayOpen(true)} className={modalPrimaryBtn}>
                <Receipt className="w-4 h-4" /> Record payment
              </button>
            )}
          </>
        }
      >
        {!s ? (
          <div className="py-10 flex items-center justify-center gap-2 text-[13px] text-gyment-muted">
            <RotateCw className="w-4 h-4 animate-spin text-primary" /> Loading invoice…
          </div>
        ) : (
          <div className={`space-y-4 ${loading ? 'opacity-70' : ''}`}>
            <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] p-4">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-[12px] text-gyment-muted">
                    {s.planName} · {s.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'}
                  </div>
                  <div className="mt-0.5 text-[26px] font-semibold tracking-tight text-gyment-text tabular-nums leading-none">{fmtMoney(s.price)}</div>
                  <div className="mt-1.5 text-[12px] text-gyment-muted">
                    {fmtDate(s.startDate)} → {fmtDate(s.renewalDate)}
                  </div>
                </div>
                <PaymentFlag flag={s.paymentStatus === 'PENDING' && s.dueDate && new Date(s.dueDate) < new Date(new Date().toDateString()) ? 'OVERDUE' : (s.paymentStatus ?? 'PENDING')} />
              </div>
              <div className="mt-4">
                <PaidBar paid={s.amountPaid ?? 0} total={s.price} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {[
                  { l: 'Paid', v: fmtMoney(s.amountPaid) },
                  { l: s.paymentStatus === 'WAIVED' ? 'Waived' : 'Balance', v: s.paymentStatus === 'WAIVED' ? '—' : fmtMoney(s.amountDue) },
                  { l: 'Due date', v: fmtDate(s.dueDate ?? s.startDate) },
                ].map((x) => (
                  <div key={x.l} className="rounded-xl bg-primary-light/40 dark:bg-primary/10 px-3 py-2">
                    <div className="text-[11px] text-gyment-muted">{x.l}</div>
                    <div className="text-[14px] font-semibold text-gyment-text tabular-nums">{x.v}</div>
                  </div>
                ))}
              </div>
              {s.paymentStatus === 'WAIVED' && s.waivedReason && (
                <p className="m-0 mt-3 text-[12.5px] text-gyment-muted">Waived — {s.waivedReason}</p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="m-0 text-[13px] font-semibold text-gyment-text">Payments</h3>
                <span className="text-[12px] text-gyment-muted">{data!.payments.length || 'None yet'}</span>
              </div>
              {data!.payments.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-primary/25 py-6 text-center text-[13px] text-gyment-muted">
                  No payments recorded for this invoice.
                </div>
              ) : (
                <ul className="m-0 p-0 list-none space-y-2">
                  {data!.payments.map((p, i) => {
                    const Icon = METHOD_META[p.method]?.icon ?? Receipt;
                    const voided = p.status !== 'CAPTURED';
                    return (
                      <motion.li
                        key={p.id}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.04 }}
                        className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 ${voided ? 'border-dashed border-stone-300 dark:border-white/10 opacity-70' : 'border-primary/15 bg-white/60 dark:bg-white/[0.03]'}`}
                      >
                        <div className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${voided ? 'bg-stone-100 text-stone-400 dark:bg-white/5' : 'bg-primary-light text-primary-dark dark:bg-primary/15 dark:text-primary'}`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className={`text-[13.5px] font-semibold text-gyment-text tabular-nums ${voided ? 'line-through' : ''}`}>
                            {fmtMoney(p.amount)} <span className="font-normal text-gyment-muted">· {METHOD_META[p.method]?.label ?? p.method}</span>
                          </div>
                          <div className="text-[12px] text-gyment-muted truncate">
                            {fmtDate(p.paidAt)} · {p.receiptNo}
                            {p.reference ? ` · ${p.reference}` : ''}
                            {p.recordedBy ? ` · by ${p.recordedBy}` : ''}
                          </div>
                          {voided && p.voidedReason && <div className="text-[12px] text-danger">Voided — {p.voidedReason}</div>}
                        </div>
                        {!voided && p.provider === 'MANUAL' && (
                          <Tooltip title="Void payment">
                            <button
                              type="button"
                              onClick={() => setVoiding(p)}
                              aria-label="Void payment"
                              className="w-8 h-8 shrink-0 rounded-full flex items-center justify-center text-gyment-muted hover:text-danger hover:bg-danger/10 cursor-pointer transition-colors"
                            >
                              <Ban className="w-4 h-4" />
                            </button>
                          </Tooltip>
                        )}
                      </motion.li>
                    );
                  })}
                </ul>
              )}
            </div>

            {s.notes && (
              <div className="text-[12px] text-gyment-muted">
                <SummaryRow label="Notes" value={<span className="text-gyment-muted">{s.notes}</span>} />
              </div>
            )}
          </div>
        )}
      </ModalShell>

      <RecordPaymentModal
        open={payOpen}
        onClose={() => setPayOpen(false)}
        invoice={s ? { ...s, gymName: s.gymName } : null}
        onSuccess={changed}
      />

      <ReasonModal
        open={waiveOpen}
        onClose={() => setWaiveOpen(false)}
        kind="waive"
        title="Waive this invoice?"
        subtitle={s ? `${s.gymName} · ${s.invoiceNo ?? ''}` : undefined}
        summary={s && <p className="m-0">Write off <b>{fmtMoney(s.amountDue)}</b> still owed on this invoice.</p>}
        onConfirm={async (reason) => {
          await subscriptionsApi.waiveInvoice(s!.id, reason);
          message.success('Invoice waived');
          changed();
        }}
      />

      <ReasonModal
        open={!!voiding}
        onClose={() => setVoiding(null)}
        kind="void"
        title="Void this payment?"
        subtitle={voiding ? `${voiding.receiptNo} · ${fmtDate(voiding.paidAt)}` : undefined}
        summary={voiding && <p className="m-0">Remove <b>{fmtMoney(voiding.amount)}</b> ({METHOD_META[voiding.method]?.label}) from this invoice.</p>}
        onConfirm={async (reason) => {
          await subscriptionsApi.voidPayment(voiding!.id, reason);
          message.success('Payment voided');
          changed();
        }}
      />
    </>
  );
}
