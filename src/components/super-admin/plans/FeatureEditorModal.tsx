'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Users, CalendarCheck, Wallet, BarChart3, Dumbbell, Sparkles, Infinity as InfinityIcon } from 'lucide-react';
import { FEATURES_CONFIG, ANALYTICS_LEVEL_INFO } from '@/data/plans';
import { ALWAYS_ON, applyDependencies, normalizePlanFeatures, ANALYTICS_LEVELS, type AnalyticsLevel, type FeatureKey } from '@/constants/planFeatures';
import { FeatureLimits } from '@/types/plan';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { FeatureEditorModalProps } from '@/types/modals';
import {
  ModalShell,
  Segmented,
  Toggle,
  modalCancelBtn,
  modalField,
  modalFieldError,
  modalPrimaryBtn,
} from '@/components/shared/ModalShell';

const LIMIT_FIELDS = [
  { key: 'Max Members', label: 'Members', hint: 'Active members the gym can register' },
  { key: 'Max Receptionists', label: 'Front desk staff', hint: 'Receptionist accounts', requires: 'attendance_front_desk' as const, offText: 'Turn on Front-desk check-in to set this limit.' },
  { key: 'Max Admins', label: 'Admins', hint: 'Gym admin accounts' },
  { key: 'Max Trainers', label: 'Trainers', hint: 'Trainer accounts', requires: 'trainers' as const, offText: 'Turn on the Trainers feature to set this limit.' },
];

const GROUP_ICONS: Record<string, typeof Users> = {
  Members: Users,
  Attendance: CalendarCheck,
  Payments: Wallet,
  Team: Dumbbell,
  Branding: Sparkles,
};
const ALL_GROUPS = Array.from(new Set(FEATURES_CONFIG.map((f) => f.group))).map((title) => ({
  title,
  icon: GROUP_ICONS[title] || Sparkles,
  keys: FEATURES_CONFIG.filter((f) => f.group === title && !ALWAYS_ON.includes(f.key as FeatureKey)).map((f) => f.key as string),
})).filter((g) => g.keys.length > 0);
const CORE_LABELS = ALWAYS_ON.map((k) => FEATURES_CONFIG.find((f) => f.key === k)?.label ?? k);
const FEATURE_BY_KEY = Object.fromEntries(FEATURES_CONFIG.map((f) => [f.key, f]));

const isValidLimit = (v: string) => !v.trim() || /^unlimited$/i.test(v.trim()) || (/^\d+$/.test(v.trim()) && Number(v) <= 1_000_000);

export const FeatureEditorModal: React.FC<FeatureEditorModalProps> = ({ open, onClose, editingPlanKey, onSuccess }) => {
  const { message } = App.useApp();

  const [activePlan, setActivePlan] = useState<PlanData | null>(null);
  const [features, setFeatures] = useState<Record<string, boolean>>({});
  const [limits, setLimits] = useState<FeatureLimits>({});
  const [analyticsLevel, setAnalyticsLevel] = useState<AnalyticsLevel>('basic');
  const [tab, setTab] = useState<'features' | 'limits'>('features');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  const loadPlan = useCallback(async () => {
    if (!editingPlanKey) return;
    try {
      setIsLoading(true);
      const res = await plansApi.getById(editingPlanKey);
      if (res.status && res.data) {
        setActivePlan(res.data);
        // Server already returns the normalized format; normalize again defensively
        const n = normalizePlanFeatures(res.data.features);
        setFeatures(n.enabledFeatures);
        setAnalyticsLevel(n.analyticsLevel);
        setLimits({ ...(n.limits as FeatureLimits) });
      }
    } catch {
      message.error('Failed to load plan features');
    } finally {
      setIsLoading(false);
    }
  }, [editingPlanKey, message]);

  useEffect(() => {
    if (open && editingPlanKey) {
      setTab('features');
      loadPlan();
    }
  }, [open, editingPlanKey, loadPlan]);

  const enabledCount = useMemo(() => Object.entries(features).filter(([k, v]) => v && !ALWAYS_ON.includes(k as FeatureKey)).length, [features]);
  const optionalTotal = FEATURES_CONFIG.length - ALWAYS_ON.length;
  const limitErrors = useMemo(
    () =>
      Object.fromEntries(
        LIMIT_FIELDS.map((f) => [f.key, 'requires' in f && f.requires && !features[f.requires] ? false : !isValidLimit(String(limits[f.key] ?? ''))])
      ),
    [limits, features]
  );
  const hasLimitErrors = Object.values(limitErrors).some(Boolean);

  // Every change goes through applyDependencies so a dependent feature can't
  // stay on when its parent is turned off.
  const setFeature = (k: string, on: boolean) =>
    setFeatures((prev) => applyDependencies({ ...(prev as Record<FeatureKey, boolean>), [k]: on }));
  const setGroup = (keys: string[], on: boolean) =>
    setFeatures((prev) => applyDependencies({ ...(prev as Record<FeatureKey, boolean>), ...Object.fromEntries(keys.map((k) => [k, on])) }));

  const handleSave = async () => {
    if (!activePlan) return;
    if (hasLimitErrors) {
      setTab('limits');
      message.error('Limits must be a whole number or Unlimited');
      return;
    }
    try {
      setIsSaving(true);
      const res = await plansApi.updateFeatures({ planKey: activePlan.id, features, analyticsLevel, limits });
      if (res.status) {
        message.success(`${activePlan.name} updated`);
        onClose();
        onSuccess?.();
      }
    } catch (error: any) {
      message.error(error?.response?.data?.message || error?.message || 'Failed to save features');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={720}
      title={activePlan ? `${activePlan.name} · Features & limits` : 'Features & limits'}
      subtitle="Choose what gyms on this plan can use, and how much."
      bodyMaxHeight="min(62dvh, 560px)"
      footer={
        <>
          <span className="sm:mr-auto text-[12.5px] text-gyment-muted text-center sm:text-left">
            {enabledCount} of {optionalTotal} extra features on
          </span>
          <button type="button" onClick={onClose} className={modalCancelBtn}>
            Cancel
          </button>
          <button type="button" onClick={handleSave} disabled={isSaving || isLoading} className={modalPrimaryBtn}>
            {isSaving && <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />}
            {isSaving ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <div className="sticky -top-5 z-10 -mx-6 -mt-5 px-6 pt-5 pb-4 bg-white/60 dark:bg-[#141414]/70 backdrop-blur-md">
        <Segmented
          id="feature-editor-tab"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'features', label: `Features · ${enabledCount}/${optionalTotal}` },
            { value: 'limits', label: 'Limits' },
          ]}
        />
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] animate-pulse" />
          ))}
        </div>
      ) : (
        <AnimatePresence mode="wait" initial={false}>
          {tab === 'features' ? (
            <motion.div
              key="features"
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 12 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              {ALL_GROUPS.map((g) => {
                const Icon = g.icon;
                const onCount = g.keys.filter((k) => features[k]).length;
                const allOn = onCount === g.keys.length;
                return (
                  <section key={g.title}>
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <span className="w-7 h-7 rounded-lg bg-primary-light text-primary-dark flex items-center justify-center">
                          <Icon className="w-3.5 h-3.5" />
                        </span>
                        <span className="text-[13.5px] font-semibold text-gyment-text">{g.title}</span>
                        <span className="text-[12px] text-gyment-muted tabular-nums">
                          {onCount}/{g.keys.length}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setGroup(g.keys, !allOn)}
                        className="text-[12px] font-medium text-primary-dark hover:underline cursor-pointer"
                      >
                        {allOn ? 'Turn all off' : 'Turn all on'}
                      </button>
                    </div>
                    <div className="rounded-xl border border-primary/15 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] divide-y divide-primary/10 dark:divide-white/[0.06]">
                      {g.keys.map((k) => {
                        const f = FEATURE_BY_KEY[k];
                        const blocked = !!f.requires?.some((r: string) => !features[r]);
                        return (
                          <label
                            key={k}
                            className={`flex items-center gap-3 px-3.5 py-2.5 transition-colors ${blocked ? 'opacity-55 cursor-not-allowed' : 'cursor-pointer hover:bg-primary/[0.04]'}`}
                          >
                            <span className="min-w-0 flex-1">
                              <span className="flex items-center gap-2 text-[13.5px] font-medium text-gyment-text">
                                {f.label}
                                {f.requires && (
                                  <span className="rounded-full bg-gyment-bg dark:bg-white/[0.06] px-2 py-0.5 text-[10.5px] font-medium text-gyment-muted">
                                    Needs {f.requires.map((r: string) => FEATURE_BY_KEY[r]?.label).join(' + ')}
                                  </span>
                                )}
                              </span>
                              <span className="block text-[12px] text-gyment-muted truncate">{f.description}</span>
                            </span>
                            {blocked ? (
                              <span className="w-10 h-6 shrink-0 rounded-full bg-stone-200 dark:bg-white/10" />
                            ) : (
                              <Toggle checked={!!features[k]} onChange={(v) => setFeature(k, v)} label={f.label} />
                            )}
                          </label>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              <section>
                <div className="flex items-center gap-2 mb-2">
                  <span className="w-7 h-7 rounded-lg bg-primary-light text-primary-dark flex items-center justify-center">
                    <BarChart3 className="w-3.5 h-3.5" />
                  </span>
                  <span className="text-[13.5px] font-semibold text-gyment-text">Analytics</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {ANALYTICS_LEVELS.map((lvl) => {
                    const active = analyticsLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setAnalyticsLevel(lvl)}
                        className={`relative text-left rounded-xl border p-3 cursor-pointer transition-colors ${
                          active ? 'border-primary' : 'border-primary/15 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] hover:border-primary/40'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="analytics-level"
                            transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                            className="absolute inset-0 rounded-xl bg-primary-light/70 dark:bg-primary/10"
                          />
                        )}
                        <span className={`relative block text-[13.5px] font-semibold ${active ? 'text-primary-dark' : 'text-gyment-text'}`}>
                          {ANALYTICS_LEVEL_INFO[lvl].label}
                        </span>
                        <span className="relative block mt-0.5 text-[11.5px] leading-snug text-gyment-muted">
                          {ANALYTICS_LEVEL_INFO[lvl].description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            </motion.div>
          ) : (
            <motion.div
              key="limits"
              initial={{ opacity: 0, x: 12 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -12 }}
              transition={{ duration: 0.2 }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              {LIMIT_FIELDS.map((lim) => {
                const off = 'requires' in lim && lim.requires ? !features[lim.requires] : false;
                const raw = off ? '' : String(limits[lim.key] ?? '');
                const unlimited = !off && /^unlimited$/i.test(raw.trim());
                const err = !off && limitErrors[lim.key];
                if (off) {
                  return (
                    <div key={lim.key} className="rounded-xl border border-dashed border-gyment-border dark:border-white/10 p-3.5 opacity-70">
                      <div className="text-[13.5px] font-medium text-gyment-text">{lim.label}</div>
                      <div className="text-[12px] text-gyment-muted">{'offText' in lim ? lim.offText : ''}</div>
                      <div className={`${modalField} mt-3 flex items-center text-gyment-muted cursor-not-allowed`}>0 · disabled</div>
                    </div>
                  );
                }
                return (
                  <div key={lim.key} className="rounded-xl border border-primary/15 dark:border-white/10 bg-white/60 dark:bg-white/[0.03] p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[13.5px] font-medium text-gyment-text">{lim.label}</div>
                        <div className="text-[12px] text-gyment-muted">{lim.hint}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLimits((p) => ({ ...p, [lim.key]: unlimited ? '' : 'Unlimited' }))}
                        className={`shrink-0 inline-flex items-center gap-1 h-7 px-2.5 rounded-full text-[12px] font-medium cursor-pointer transition-colors ${
                          unlimited ? 'bg-primary text-white' : 'bg-primary-light text-primary-dark hover:bg-primary/20'
                        }`}
                      >
                        <InfinityIcon className="w-3.5 h-3.5" /> Unlimited
                      </button>
                    </div>
                    <input
                      type="text"
                      inputMode="numeric"
                      disabled={unlimited}
                      value={unlimited ? '' : raw}
                      onChange={(e) => setLimits((p) => ({ ...p, [lim.key]: e.target.value.replace(/[^\d]/g, '') }))}
                      placeholder={unlimited ? 'No limit' : 'e.g. 100'}
                      className={`${modalField} mt-3 disabled:opacity-60 ${err ? modalFieldError : ''}`}
                    />
                    {err && <p className="m-0 mt-1 text-[12px] text-danger">Use a whole number or Unlimited</p>}
                  </div>
                );
              })}
              <p className="sm:col-span-2 m-0 text-[12px] text-gyment-muted">
                An empty field is shown as Unlimited on the plan.
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      )}
    </ModalShell>
  );
};
