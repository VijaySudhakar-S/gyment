'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlarmClock, Copy, TriangleAlert, Wallet, X } from 'lucide-react';
import { App } from 'antd';
import { useGymBilling } from '@/hooks/useGymBilling';
import { ModalShell, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { ContactUs } from '@/components/shared/ContactUs';
import { useGymAdmin } from '@/context/GymAdminContext';

const fmtMoney = (n: number) => '₹' + n.toLocaleString('en-IN', { maximumFractionDigits: 2 });
const fmtDay = (d: string) => new Date(`${d.slice(0, 10)}T12:00:00+05:30`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const DISMISS_KEY = 'gyment:billing-banner-dismissed';

/**
 * Thin banner at the top of the gym-admin app: renewal due soon, payment due, or grace period.
 * Due-soon can be dismissed for the day; grace can't.
 */
export function BillingBanner() {
  const { message } = App.useApp();
  const status = useGymBilling();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return typeof window !== 'undefined' && localStorage.getItem(DISMISS_KEY) === new Date().toDateString();
    } catch {
      return false;
    }
  });
  const [payOpen, setPayOpen] = useState(false);
  const { gymName } = useGymAdmin();


  if (!status || status.state === 'OK' || status.state === 'EXPIRED') return null;
  const grace = status.state === 'GRACE';
  if (dismissed && !grace) return null;

  const days = status.daysLeft ?? 0;
  const when = status.deadline ? fmtDay(status.deadline) : '';
  // free trial (never paid): no payment talk — just "trial ends/ended, contact us"
  const trial = status.isTrial || status.wasTrial;
  const text = trial
    ? grace
      ? `Your free trial has ended. Contact us to continue — the account will be paused ${days <= 0 ? 'after today' : `in ${days} day${days === 1 ? '' : 's'} (${when})`}.`
      : `Your free trial ends ${days <= 0 ? 'today' : `on ${when}`}. Contact us to continue using GYMENT.`
    : grace
    ? `Payment overdue — your account will be paused ${days <= 0 ? 'after today' : `in ${days} day${days === 1 ? '' : 's'} (${when})`}.`
    : status.state === 'PAYMENT_DUE'
      ? `Subscription payment${status.amountDue ? ` of ${fmtMoney(status.amountDue)}` : ''} is due${when ? ` on ${when}` : ''}.`
      : status.isTrial
        ? `Your free trial ends ${days <= 0 ? 'today' : `on ${when}`}. Renew to keep using GYMENT.`
        : `Your ${status.planName ?? ''} plan renews ${days <= 0 ? 'today' : `on ${when}`}.`;

  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      message.success('Copied');
    } catch {
      message.info(v);
    }
  };

  return (
    <>
      <AnimatePresence>
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          className={`relative z-20 overflow-hidden border-b ${grace ? 'bg-red-50/95 border-red-200 text-red-800 dark:bg-red-500/15 dark:border-red-500/25 dark:text-red-200' : 'bg-amber-50/95 border-amber-200 text-amber-900 dark:bg-amber-500/10 dark:border-amber-500/20 dark:text-amber-200'} backdrop-blur`}
        >
          <div className="flex items-center gap-3 px-4 sm:px-6 lg:px-8 py-2 text-[13px]">
            {grace ? <TriangleAlert className="w-4 h-4 shrink-0" /> : <AlarmClock className="w-4 h-4 shrink-0" />}
            <span className="flex-1 min-w-0">
              {text}
              {!status.isOwner && ' Please let the gym owner know.'}
            </span>
            {status.isOwner && (
              <button
                type="button"
                onClick={() => setPayOpen(true)}
                className={`shrink-0 h-7 px-3 rounded-full text-[12px] font-semibold cursor-pointer text-white ${grace ? 'bg-red-600 hover:bg-red-700' : 'bg-primary hover:bg-primary-dark'}`}
              >
                {trial ? 'Contact us' : 'How to pay'}
              </button>
            )}
            {!grace && (
              <button
                type="button"
                aria-label="Dismiss for today"
                onClick={() => {
                  setDismissed(true);
                  try {
                    localStorage.setItem(DISMISS_KEY, new Date().toDateString());
                  } catch {
                    /* ignore */
                  }
                }}
                className="shrink-0 w-6 h-6 rounded-full flex items-center justify-center opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {trial ? (
        <ModalShell
          open={payOpen}
          onClose={() => setPayOpen(false)}
          width={420}
          title={grace ? 'Your free trial has ended' : 'Continue after your free trial'}
          subtitle={status.planName ? `Trial plan: ${status.planName}` : undefined}
          footer={<button type="button" onClick={() => setPayOpen(false)} className={modalPrimaryBtn}>Close</button>}
        >
          <div className="space-y-4">
            <p className="m-0 text-[13.5px] leading-relaxed text-gyment-text">
              {grace
                ? `Talk to the ${status.contact.name} team to choose a plan. ${when ? `Your account stays open till ${when}, then it's paused.` : ''} Your members and data are safe.`
                : `Your trial runs till ${when}. Talk to the ${status.contact.name} team to choose a plan and keep everything running without a break.`}
            </p>
            <ContactUs contact={status.contact} message={`Hi ${status.contact.name}, I'd like to continue Gyment for ${gymName || 'my gym'} after the free trial.`} />
            {(status.contact.phone || status.contact.email) && (
              <p className="m-0 text-[12px] text-gyment-muted">{[status.contact.phone, status.contact.email].filter(Boolean).join(' · ')}</p>
            )}
          </div>
        </ModalShell>
      ) : (
      <ModalShell
        open={payOpen}
        onClose={() => setPayOpen(false)}
        width={440}
        title="Pay your GYMENT subscription"
        subtitle={status.invoiceNo ? `Invoice ${status.invoiceNo}` : status.planName ?? undefined}
        footer={<button type="button" onClick={() => setPayOpen(false)} className={modalPrimaryBtn}>Got it</button>}
      >
        <div className="space-y-3">
          {status.amountDue ? (
            <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] p-4 text-center">
              <div className="text-[12px] text-gyment-muted">Amount due</div>
              <div className="text-[28px] font-semibold text-gyment-text tabular-nums">{fmtMoney(status.amountDue)}</div>
              {when && <div className="text-[12.5px] text-gyment-muted">{grace ? `Pay by ${when} to avoid a pause` : `Due ${when}`}</div>}
            </div>
          ) : null}
          {status.payTo?.upiId && (
            <button type="button" onClick={() => copy(status.payTo!.upiId!)} className="w-full flex items-center justify-between gap-3 rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] px-4 py-3 cursor-pointer hover:border-primary/40 text-left">
              <span>
                <span className="block text-[12px] text-gyment-muted">UPI{status.payTo.payeeName ? ` · ${status.payTo.payeeName}` : ''}</span>
                <span className="block text-[15px] font-semibold text-gyment-text">{status.payTo.upiId}</span>
              </span>
              <Copy className="w-4 h-4 text-gyment-muted" />
            </button>
          )}
          {status.payTo?.bankDetails && (
            <div className="rounded-2xl border border-primary/15 bg-white/60 dark:bg-white/[0.03] px-4 py-3">
              <div className="text-[12px] text-gyment-muted flex items-center gap-1.5"><Wallet className="w-3.5 h-3.5" /> Bank transfer</div>
              <pre className="m-0 mt-1 whitespace-pre-wrap font-sans text-[13px] text-gyment-text">{status.payTo.bankDetails}</pre>
            </div>
          )}
          {!status.payTo?.upiId && !status.payTo?.bankDetails && (
            <p className="m-0 text-[13px] text-gyment-muted">Contact GYMENT support for payment details.</p>
          )}
          <p className="m-0 text-[12px] text-gyment-muted">
            After paying, share the transaction ID with GYMENT support{status.invoiceNo ? ` and mention ${status.invoiceNo}` : ''}. Your account updates as soon as the payment is recorded.
          </p>
        </div>
      </ModalShell>
      )}
    </>
  );
}
