'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { App } from 'antd';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { motion } from 'framer-motion';
import { Tooltip } from 'antd';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { FEATURES_CONFIG } from '@/data/plans';
import { normalizePlanFeatures } from '@/constants/planFeatures';
import { fmtRs } from '@/lib/formatters';
import { Plus, Trash2, Pencil, SlidersHorizontal, Package, AlertTriangle, Users, UserCog, Sparkles, Power, Building2 } from 'lucide-react';
import { PlanFormModal } from '@/components/super-admin/plans/PlanFormModal';
import { FeatureEditorModal } from '@/components/super-admin/plans/FeatureEditorModal';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { gymsApi, GymData } from '@/lib/api/superadmin/gyms.api';

export default function PlansPage() {
  const { message, modal } = App.useApp();

  const [editingPlanKey, setEditingPlanKey] = useState<string | null>(null);
  const [featureModalOpen, setFeatureModalOpen] = useState(false);

  const [planList, setPlanList] = useState<PlanData[]>([]);
  const [gymList, setGymList] = useState<GymData[]>([]);
  const [isPlansLoading, setIsPlansLoading] = useState(true);
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [selectedPlanToEdit, setSelectedPlanToEdit] = useState<PlanData | null>(null);

  const loadPlans = useCallback(async () => {
    try {
      setIsPlansLoading(true);
      const res = await plansApi.getAll();
      if (res.status && Array.isArray(res.data)) {
        setPlanList(res.data);
      }
    } catch (error: any) {
      message.error(error.message || 'Failed to load plans');
    } finally {
      setIsPlansLoading(false);
    }
  }, [message]);

  const loadGyms = useCallback(async () => {
    try {
      const res = await gymsApi.getAll();
      if (res.status && Array.isArray(res.data)) {
        setGymList(res.data);
      }
    } catch (error) {
      console.error('Failed to load gyms:', error);
    }
  }, []);

  useEffect(() => {
    loadPlans();
    loadGyms();
  }, [loadPlans, loadGyms]);

  /**
   * Per-plan numbers from each gym's real subscription: paying (ACTIVE) and
   * TRIAL gyms, and recurring revenue using the subscribed price and billing
   * cycle (a yearly subscription contributes price / 12 per month).
   */
  const planStats = useMemo(() => {
    const map: Record<string, { active: number; trial: number; mrr: number }> = {};
    for (const gym of gymList) {
      const sub = gym.activeSubscription;
      if (!sub?.planId) continue;
      const m = (map[sub.planId] ||= { active: 0, trial: 0, mrr: 0 });
      if (sub.status === 'TRIAL') {
        m.trial += 1;
      } else if (sub.status === 'ACTIVE') {
        m.active += 1;
        const price = Number(sub.price) || 0;
        m.mrr += String(sub.billingCycle).toUpperCase() === 'YEARLY' ? price / 12 : price;
      }
    }
    return map;
  }, [gymList]);
  const statsFor = (id: string) => planStats[id] || { active: 0, trial: 0, mrr: 0 };

  const handleOpenFeatureEditor = (id: string) => {
    setEditingPlanKey(id);
    setFeatureModalOpen(true);
  };

  const handleCreateNewPlan = () => {
    setSelectedPlanToEdit(null);
    setFormModalOpen(true);
  };

  const handleEditPlan = (plan: PlanData) => {
    setSelectedPlanToEdit(plan);
    setFormModalOpen(true);
  };

  const handleFormModalClose = (didSave?: boolean) => {
    setFormModalOpen(false);
    setSelectedPlanToEdit(null);
    if (didSave) {
      loadPlans();
    }
  };

  const handleTogglePlan = async (plan: PlanData) => {
    const action = plan.isActive ? 'disable' : 'enable';
    const activeGymsCount = statsFor(plan.id).active + statsFor(plan.id).trial;

    // Warn if disabling a plan with active subscribers
    if (plan.isActive && activeGymsCount > 0) {
      modal.confirm({
        title: `Disable Plan "${plan.name}"?`,
        icon: <AlertTriangle className="text-amber-500 w-5 h-5" />,
        content: (
          <div className="text-sm text-gyment-muted space-y-1.5">
            <p>This plan has <b className="text-gyment-text">{activeGymsCount} active or trial gym subscription{activeGymsCount !== 1 ? 's' : ''}</b>.</p>
            <p>Disabling it won&apos;t cancel existing subscriptions, but the plan will no longer be available for new signups.</p>
          </div>
        ),
        okText: 'Disable Plan',
        okType: 'danger',
        centered: true,
        onOk: () => doToggle(plan, action),
      });
      return;
    }

    doToggle(plan, action);
  };

  const doToggle = async (plan: PlanData, action: string) => {
    try {
      const res = await plansApi.toggleStatus(plan.id, !plan.isActive);
      if (res.status) {
        message.success(`Plan ${action}d successfully`);
        await loadPlans();
      }
    } catch (error: any) {
      message.error(error.message || `Failed to ${action} plan`);
    }
  };

  const handleDeletePlan = (plan: PlanData) => {
    // Use activeGymsCount from backend (server-authoritative) if available,
    // fall back to local gymList computation
    const activeGymsCount = plan.activeGymsCount ?? statsFor(plan.id).active + statsFor(plan.id).trial;

    if (activeGymsCount > 0) {
      modal.warning({
        title: 'Cannot Delete Plan',
        content: `The plan "${plan.name}" currently has ${activeGymsCount} active or trial gym subscription(s). Please migrate or cancel the gyms' subscriptions before deleting this plan.`,
        okText: 'Understood',
        centered: true,
      });
      return;
    }

    modal.confirm({
      title: `Delete Plan "${plan.name}"?`,
      content: `Are you sure you want to permanently delete the "${plan.name}" plan? This action cannot be undone.`,
      okText: 'Delete Plan',
      okType: 'danger',
      centered: true,
      onOk: async () => {
        try {
          const res = await plansApi.delete(plan.id);
          if (res.status) {
            message.success('Plan deleted successfully');
            await loadPlans();
          }
        } catch (error: any) {
          message.error(error.message || 'Failed to delete plan');
        }
      },
    });
  };

  const iconBtn =
    'w-8 h-8 rounded-full border border-gyment-border dark:border-white/10 flex items-center justify-center text-gyment-muted cursor-pointer transition-all duration-150 hover:scale-110 active:scale-95';
  const limitText = (v: unknown, noun: string) =>
    !v || String(v).toLowerCase() === 'unlimited' ? `Unlimited ${noun}` : `Up to ${v} ${noun}`;

  const totals = planList.reduce(
    (t, p) => {
      const st = statsFor(p.id);
      return { gyms: t.gyms + st.active, trial: t.trial + st.trial, mrr: t.mrr + st.mrr };
    },
    { gyms: 0, trial: 0, mrr: 0 }
  );

  return (
    <>
      <Topbar
        title="Plans"
        subtitle="Subscription plans gyms can buy, with their limits and features."
        actions={
          <button
            type="button"
            onClick={handleCreateNewPlan}
            className="group h-10 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
            Create Plan
          </button>
        }
      />

      <motion.main
        variants={dashStagger}
        initial="hidden"
        animate="show"
        className="users-page w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8 space-y-5"
      >
        {isPlansLoading && planList.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="g-card h-82.5 animate-pulse" />
            ))}
          </div>
        ) : planList.length === 0 ? (
          <motion.div variants={dashItem} className="g-card flex flex-col items-center text-center py-14 px-4">
            <span className="w-14 h-14 rounded-2xl bg-primary-light text-primary-dark flex items-center justify-center mb-4">
              <Package className="w-6 h-6" />
            </span>
            <div className="font-semibold text-[15px] text-gyment-text">No plans yet</div>
            <div className="mt-1 text-[13px] text-gyment-muted max-w-sm">Create your first plan so gyms can subscribe.</div>
            <button
              type="button"
              onClick={handleCreateNewPlan}
              className="mt-4 h-9 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Plus className="w-3.5 h-3.5" /> Create plan
            </button>
          </motion.div>
        ) : (
          <>
            {/* Plan cards */}
            <motion.div variants={dashStagger} className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {planList.map((plan) => {
                const st = statsFor(plan.id);
                const norm = normalizePlanFeatures(plan.features);
                const enabledCount = Object.values(norm.enabledFeatures).filter(Boolean).length;
                const featurePct = Math.round((enabledCount / FEATURES_CONFIG.length) * 100);
                const annualIfMonthly = plan.monthlyPrice * 12;
                const savePct = annualIfMonthly > 0 ? Math.round(((annualIfMonthly - plan.yearlyPrice) / annualIfMonthly) * 100) : 0;

                return (
                  <motion.article
                    key={plan.id}
                    variants={dashItem}
                    whileHover={{ y: -3 }}
                    transition={{ duration: 0.2 }}
                    className={`g-card relative flex flex-col p-5 sm:p-6 ${plan.isActive ? '' : 'opacity-75'}`}
                  >
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-gyment-text truncate">{plan.name}</h3>
                          <span
                            className={`inline-flex items-center gap-1 text-[11.5px] font-semibold ${plan.isActive ? 'text-primary-dark' : 'text-gyment-muted'}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${plan.isActive ? 'bg-primary' : 'bg-stone-400'}`} />
                            {plan.isActive ? 'Live' : 'Disabled'}
                          </span>
                        </div>
                        {plan.description && (
                          <p className="m-0 mt-1 text-[12.5px] leading-snug text-gyment-muted line-clamp-2">{plan.description}</p>
                        )}
                      </div>
                    </div>

                    {/* Price */}
                    <div className="mt-5 flex items-end gap-1.5">
                      <span className="text-[32px] font-semibold leading-none tracking-[-0.03em] text-gyment-text tabular-nums">
                        {fmtRs(plan.monthlyPrice)}
                      </span>
                      <span className="mb-0.5 text-[13px] text-gyment-muted">/ month</span>
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[12.5px] text-gyment-muted">
                      <span>{fmtRs(plan.yearlyPrice)} billed yearly</span>
                      {savePct > 0 && (
                        <span className="rounded-full bg-primary-light text-primary-dark text-[11px] font-semibold px-2 py-0.5">Save {savePct}%</span>
                      )}
                    </div>

                    {/* Limits */}
                    <ul className="m-0 mt-5 p-0 list-none space-y-2.5 text-[13px] text-gyment-text">
                      <li className="flex items-center gap-2.5">
                        <Users className="w-4 h-4 text-primary shrink-0" />
                        {limitText(norm.limits['Max Members'], 'members')}
                      </li>
                      <li className="flex items-center gap-2.5">
                        <UserCog className="w-4 h-4 text-primary shrink-0" />
                        {limitText(norm.limits['Max Receptionists'], 'front-desk staff')}
                      </li>
                      <li>
                        <div className="flex items-center gap-2.5">
                          <Sparkles className="w-4 h-4 text-primary shrink-0" />
                          <span>
                            {enabledCount} of {FEATURES_CONFIG.length} features ·{' '}
                            {/* <span className="text-gyment-muted">{ANALYTICS_LEVEL_INFO[norm.analyticsLevel].label} analytics</span> */}
                          </span>
                        </div>
                        <div className="mt-2 ml-6.5 h-1.5 rounded-full bg-primary/10 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${featurePct}%` }}
                            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.2 }}
                            className="h-full rounded-full bg-[linear-gradient(90deg,#35c477,#1f8954)]"
                          />
                        </div>
                      </li>
                    </ul>

                    {/* Usage */}
                    <div className="mt-5 grid grid-cols-2 gap-2">
                      <div className="rounded-2xl bg-primary-light/50 dark:bg-white/[0.04] px-3 py-2.5">
                        <div className="text-[18px] font-semibold text-gyment-text tabular-nums leading-none">
                          {st.active}
                          {st.trial > 0 && <span className="ml-1 text-[11.5px] font-medium text-info">+{st.trial} trial</span>}
                        </div>
                        <div className="mt-1 text-[11.5px] text-gyment-muted">Gyms on plan</div>
                      </div>
                      <div className="rounded-2xl bg-primary-light/50 dark:bg-white/[0.04] px-3 py-2.5">
                        <div className="text-[18px] font-semibold text-gyment-text tabular-nums leading-none">{fmtRs(Math.round(st.mrr))}</div>
                        <div className="mt-1 text-[11.5px] text-gyment-muted">Monthly revenue</div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-5 pt-4 border-t border-gyment-border/70 dark:border-white/[0.06] flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleOpenFeatureEditor(plan.id)}
                        className="flex-1 h-9 rounded-full bg-primary hover:bg-primary-dark text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors active:scale-[0.98]"
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" /> Features &amp; limits
                      </button>
                      <Tooltip title="Edit plan">
                        <button type="button" onClick={() => handleEditPlan(plan)} className={`${iconBtn} hover:text-gyment-text`} aria-label="Edit plan">
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip title={plan.isActive ? 'Disable plan' : 'Enable plan'}>
                        <button
                          type="button"
                          onClick={() => handleTogglePlan(plan)}
                          className={`${iconBtn} ${plan.isActive ? 'hover:text-warning' : 'text-primary'}`}
                          aria-label={plan.isActive ? 'Disable plan' : 'Enable plan'}
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                      <Tooltip title="Delete plan">
                        <button type="button" onClick={() => handleDeletePlan(plan)} className={`${iconBtn} hover:text-danger hover:border-danger/40`} aria-label="Delete plan">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </Tooltip>
                    </div>
                  </motion.article>
                );
              })}
            </motion.div>

            {/* Revenue by plan */}
            <motion.section variants={dashItem} className="g-card overflow-hidden">
              <div className="flex flex-wrap items-end justify-between gap-3 px-5 sm:px-6 pt-5 pb-4">
                <div>
                  <h2 className="m-0 text-[15.5px] font-semibold text-gyment-text">Revenue by plan</h2>
                  <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">From each gym's subscribed price and billing cycle</p>
                </div>
                <div className="text-right">
                  <div className="text-[20px] font-semibold text-gyment-text tabular-nums leading-none">{fmtRs(Math.round(totals.mrr))}</div>
                  <div className="mt-1 text-[11.5px] text-gyment-muted">
                    MRR · {totals.gyms} paying{totals.trial > 0 ? ` · ${totals.trial} trial` : ''}
                  </div>
                </div>
              </div>

              <div className="divide-y divide-gyment-border/70 dark:divide-white/[0.06] border-t border-gyment-border/70 dark:border-white/[0.06]">
                {planList.map((plan, i) => {
                  const st = statsFor(plan.id);
                  const share = totals.mrr > 0 ? (st.mrr / totals.mrr) * 100 : 0;
                  return (
                    <div key={plan.id} className="grid grid-cols-2 sm:grid-cols-[1.4fr_1fr_1fr_1fr] items-center gap-x-4 gap-y-2 px-5 sm:px-6 py-3.5">
                      <div className="min-w-0 col-span-2 sm:col-span-1">
                        <div className="flex items-center gap-2">
                          <span className="w-8 h-8 rounded-xl bg-primary-light text-primary-dark flex items-center justify-center shrink-0">
                            <Building2 className="w-4 h-4" />
                          </span>
                          <span className="font-semibold text-[14px] text-gyment-text truncate">{plan.name}</span>
                          {!plan.isActive && <span className="text-[11px] text-gyment-muted">· disabled</span>}
                        </div>
                        <div className="mt-2 h-1 rounded-full bg-primary/10 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${share}%` }}
                            transition={{ duration: 0.8, delay: 0.1 + i * 0.05, ease: [0.22, 1, 0.36, 1] }}
                            className="h-full bg-primary rounded-full"
                          />
                        </div>
                      </div>
                      <div className="text-[13px]">
                        <div className="text-gyment-muted text-[11px] sm:hidden">Gyms</div>
                        <span className="font-semibold text-gyment-text tabular-nums">{st.active}</span>
                        {st.trial > 0 && <span className="ml-1 text-[11.5px] text-info">+{st.trial} trial</span>}
                      </div>
                      <div className="text-[13px]">
                        <div className="text-gyment-muted text-[11px] sm:hidden">Monthly</div>
                        <span className="font-semibold text-gyment-text tabular-nums">{fmtRs(Math.round(st.mrr))}</span>
                      </div>
                      <div className="text-[13px] sm:text-right">
                        <div className="text-gyment-muted text-[11px] sm:hidden">Yearly run-rate</div>
                        <span className="text-gyment-muted tabular-nums">{fmtRs(Math.round(st.mrr * 12))}/yr</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.section>
          </>
        )}
      </motion.main>

      {/* Plan Form Modal for Create & Edit */}
      <PlanFormModal
        open={formModalOpen}
        onClose={handleFormModalClose}
        planToEdit={selectedPlanToEdit}
      />

      {/* Feature Editor Modal */}
      <FeatureEditorModal
        open={featureModalOpen}
        onClose={() => setFeatureModalOpen(false)}
        editingPlanKey={editingPlanKey}
        onSuccess={() => loadPlans()}
      />
    </>
  );
}
