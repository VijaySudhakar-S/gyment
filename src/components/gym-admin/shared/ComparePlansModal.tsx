'use client';

import React from 'react';
import { Modal } from 'antd';
import { motion } from 'framer-motion';
import { Check, Crown, Lock, X } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useGymAdmin } from '@/context/GymAdminContext';
import { ALL_GYM_FEATURES, fmtRs, FEATURE_NAME_TO_KEY, featureLabel } from '@/utils/gymAdminHelpers';

type Plan = { id: string; name: string; monthlyPrice: number; memberLimitText?: string; staffLimitText?: string; features?: Record<string, boolean> };

const SUPPORT = '919943403099';

/** GYMENT plans side by side. Owners can't self-switch yet, so each plan's button opens WhatsApp to GYMENT with the request filled in. */
export const ComparePlansModal: React.FC = () => {
  const { isCompareModalOpen, closeCompareModal, planName, availablePlans, gymName } = useGymAdmin();
  const plans = [...(availablePlans as Plan[])].sort((a, b) => a.monthlyPrice - b.monthlyPrice);
  const cur = plans.findIndex((p) => p.name.toLowerCase() === planName.toLowerCase());
  const has = (p: Plan, f: string) => Boolean(p.features?.[FEATURE_NAME_TO_KEY[f as keyof typeof FEATURE_NAME_TO_KEY]]);
  const ask = (p: Plan, up: boolean) =>
    `https://wa.me/${SUPPORT}?text=${encodeURIComponent(`Hi GYMENT team, this is ${gymName || 'my gym'}. I'm on the ${planName} plan and would like to ${up ? 'upgrade' : 'move'} to the ${p.name} plan (${fmtRs(p.monthlyPrice)}/month).`)}`;

  return (
    <Modal open={isCompareModalOpen} onCancel={closeCompareModal} footer={null} width={960} centered closeIcon={null} styles={{ mask: { backdropFilter: 'blur(6px)', background: 'rgba(15,23,20,0.35)' }, container: { padding: 0, overflow: 'hidden', borderRadius: 24 } }}>
      <div className="relative px-6 sm:px-8 pt-7 pb-5">
        <button type="button" aria-label="Close" onClick={closeCompareModal} className="absolute right-4 top-4 w-9 h-9 rounded-full hover:bg-gyment-text/[0.05] flex items-center justify-center text-gyment-muted cursor-pointer">
          <X className="w-5 h-5" />
        </button>
        <h2 className="m-0 text-[22px] font-semibold text-gyment-text">Choose the plan that fits your gym</h2>
        <p className="m-0 mt-1 text-[13.5px] text-gyment-muted">You’re on <b className="text-gyment-text">{planName}</b>. To switch, message us on WhatsApp — we’ll change it the same day.</p>
      </div>

      <div className="px-4 sm:px-8 pb-7 max-h-[72vh] overflow-y-auto">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((p, i) => {
            const isCur = i === cur;
            const best = i === plans.length - 1;
            const up = cur === -1 || i > cur;
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i, duration: 0.25 }}
                className={`relative flex flex-col rounded-2xl p-5 border ${isCur ? 'border-[#2fae68] bg-[#2fae68]/[0.05] shadow-[0_8px_24px_-12px_rgba(31,137,84,0.45)]' : 'border-gyment-text/[0.08] bg-white dark:bg-white/[0.02]'}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="m-0 text-[17px] font-semibold text-gyment-text flex items-center gap-1.5">
                    {best && <Crown className="w-4 h-4 text-amber-500" />} {p.name}
                  </h3>
                  {isCur && <span className="h-6 px-2.5 rounded-full bg-[#1f8954] text-white text-[11.5px] font-semibold inline-flex items-center">Your plan</span>}
                </div>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-[30px] font-bold tracking-tight text-gyment-text tabular-nums">{fmtRs(p.monthlyPrice)}</span>
                  <span className="text-[13px] text-gyment-muted">/ month</span>
                </div>
                <ul className="m-0 mt-4 pt-4 border-t border-gyment-text/[0.06] p-0 list-none space-y-2 flex-1">
                  {[p.memberLimitText, p.staffLimitText].filter(Boolean).map((t) => (
                    <li key={t} className="flex items-center gap-2 text-[13px] font-semibold text-gyment-text">
                      <span className="w-[18px] h-[18px] rounded-full bg-[#2fae68]/15 text-[#1f8954] flex items-center justify-center shrink-0"><Check className="w-3 h-3 stroke-[3]" /></span>
                      {t}
                    </li>
                  ))}
                  {ALL_GYM_FEATURES.map((f) => {
                    const on = has(p, f);
                    return (
                      <li key={f} className={`flex items-center gap-2 text-[13px] ${on ? 'text-gyment-text' : 'text-gyment-muted/70'}`}>
                        {on ? (
                          <span className="w-[18px] h-[18px] rounded-full bg-[#2fae68]/15 text-[#1f8954] flex items-center justify-center shrink-0"><Check className="w-3 h-3 stroke-[3]" /></span>
                        ) : (
                          <span className="w-[18px] h-[18px] flex items-center justify-center shrink-0"><Lock className="w-3 h-3" /></span>
                        )}
                        <span className={on ? '' : 'line-through decoration-gyment-text/20'}>{featureLabel(f)}</span>
                      </li>
                    );
                  })}
                </ul>

                {isCur ? (
                  <div className="mt-5 h-11 rounded-xl bg-[#2fae68]/10 text-[#1f8954] text-[13.5px] font-semibold flex items-center justify-center gap-1.5"><Check className="w-4 h-4" /> Current plan</div>
                ) : (
                  <a href={ask(p, up)} target="_blank" rel="noreferrer" className={`mt-5 h-11 rounded-xl text-[13.5px] font-semibold flex items-center justify-center gap-2 transition-colors ${up ? '!text-white bg-[#1f8954] hover:bg-[#1a7547]' : '!text-gyment-text border border-gyment-text/10 hover:bg-gyment-text/[0.03]'}`}>
                    <WhatsAppIcon className="w-4 h-4" /> {up ? `Upgrade to ${p.name}` : `Switch to ${p.name}`}
                  </a>
                )}
              </motion.div>
            );
          })}
        </div>
        <p className="m-0 mt-4 text-center text-[12px] text-gyment-muted">Prices are per month. Your data stays safe when you change plans.</p>
      </div>
    </Modal>
  );
};
