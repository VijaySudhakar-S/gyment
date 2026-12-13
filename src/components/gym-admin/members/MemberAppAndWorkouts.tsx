'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { App, Tooltip } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Smartphone, KeyRound, Copy, Check, ClipboardList, Dumbbell, Plus, Pencil, Trash2 } from 'lucide-react';
import { WorkoutEditor, type EditorStart } from '@/components/trainer/WorkoutEditor';
import { TemplatePicker } from '@/components/trainer/TemplatePicker';
import { adminTemplatesApi } from '@/lib/api/gymadmin/templates.api';
import { waTo, workoutPlanText } from '@/lib/share/workoutMessages';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useGymAdmin } from '@/context/GymAdminContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { workoutsApi, WorkoutPlanItem } from '@/lib/api/gymadmin/workouts.api';
import { modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';

const card = 'g-card p-5 sm:p-6';
const errMsg = (e: unknown, fallback: string) => {
  const x = e as { response?: { data?: { message?: string } }; message?: string } | null;
  return x?.response?.data?.message || x?.message || fallback;
};

/* ------------------------------------------------------------------ */
/* Workout plans                                                       */
/* ------------------------------------------------------------------ */

export function MemberWorkoutsCard({ memberId, member }: { memberId: string; member: { name: string; phone: string; gymName: string } }) {
  const { message, modal } = App.useApp();
  const { hasFeature } = useGymAdmin();
  const role = tokenStorage.getUser<{ role?: string }>()?.role;
  const canEdit = role !== 'RECEPTIONIST';
  const [plans, setPlans] = useState<WorkoutPlanItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // editor: a plan to edit, or a fresh one (optionally started from a template)
  const [editor, setEditor] = useState<{ n: number; plan: WorkoutPlanItem | null; start: EditorStart | null } | null>(null);
  const [picking, setPicking] = useState(false);
  const enabled = hasFeature('trainer_workouts');

  const load = useCallback(async () => {
    try {
      const res = await workoutsApi.list(memberId);
      setPlans(res.data || []);
      setError(null);
    } catch (e) {
      setError(errMsg(e, 'Could not load workout plans'));
    }
  }, [memberId]);

  useEffect(() => {
    if (!enabled) return;
    const h = setTimeout(load, 0);
    return () => clearTimeout(h);
  }, [enabled, load]);

  if (!enabled) return null;

  const remove = (p: WorkoutPlanItem) =>
    modal.confirm({
      title: `Delete "${p.title}"?`,
      content: 'The member will no longer see this plan in their app.',
      okText: 'Delete',
      okType: 'danger',
      centered: true,
      onOk: async () => {
        try {
          await workoutsApi.remove(p.id);
          message.success('Workout plan deleted');
          load();
        } catch (e) {
          message.error(errMsg(e, 'Could not delete'));
        }
      },
    });

  return (
    <section className={card}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="w-10 h-10 rounded-xl bg-primary-light text-primary-dark flex items-center justify-center">
            <Dumbbell className="w-[18px] h-[18px]" />
          </span>
          <div>
            <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Workout plans</h3>
            <p className="m-0 text-[12.5px] text-gyment-muted">Shown to the member in their app.</p>
          </div>
        </div>
        {canEdit && !error && (
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setPicking(true)} className="h-9 px-3.5 rounded-full text-[13px] font-semibold text-primary-dark dark:text-primary hover:bg-primary/10 inline-flex items-center gap-1.5 cursor-pointer">
              <ClipboardList className="w-4 h-4" /> From template
            </button>
            <button type="button" onClick={() => setEditor({ n: Date.now(), plan: null, start: null })} className={`${modalPrimaryBtn} h-9 px-4 text-[13px]`}>
              <Plus className="w-4 h-4" /> New plan
            </button>
          </div>
        )}
      </div>

      <div className="mt-4">
        {error ? (
          <p className="m-0 text-[13px] text-gyment-muted">{error}</p>
        ) : plans === null ? (
          <div className="h-16 rounded-xl bg-black/[0.04] dark:bg-white/[0.05] animate-pulse" />
        ) : plans.length === 0 ? (
          <p className="m-0 text-[13px] text-gyment-muted">No workout plans yet.</p>
        ) : (
          <div className="divide-y divide-primary/10 dark:divide-white/[0.06] rounded-xl border border-primary/15 dark:border-white/10">
            {plans.map((p) => (
              <div key={p.id} className="flex items-center gap-3 px-4 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-[14px] text-gyment-text truncate">{p.title}</span>
                    {!p.isActive && <span className="text-[11px] text-gyment-muted">· paused</span>}
                  </div>
                  <div className="text-[12px] text-gyment-muted truncate">
                    {p.exercises.length} exercises{p.trainer?.name ? ` · ${p.trainer.name}` : ''} · updated{' '}
                    {new Date(p.updatedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </div>
                </div>
                <Tooltip title="Share on WhatsApp">
                  <a
                    href={waTo(member.phone, workoutPlanText({ firstName: member.name.split(' ')[0], gymName: member.gymName, trainerName: p.trainer?.name, title: p.title, notes: p.notes, exercises: p.exercises as EditorStart['exercises'] }))}
                    target="_blank"
                    rel="noreferrer"
                    aria-label="Share plan on WhatsApp"
                    className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-primary/10"
                  >
                    <WhatsAppIcon className="w-4 h-4" />
                  </a>
                </Tooltip>
                {canEdit && (
                  <div className="flex items-center gap-1">
                    <Tooltip title="Edit">
                      <button type="button" onClick={() => setEditor({ n: Date.now(), plan: p, start: { title: p.title, notes: p.notes ?? null, exercises: p.exercises as EditorStart['exercises'] } })} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-gyment-bg cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <button type="button" onClick={() => remove(p)} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted hover:text-danger hover:bg-danger-light cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </Tooltip>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <TemplatePicker
        open={picking}
        api={adminTemplatesApi}
        onClose={() => setPicking(false)}
        onPick={(t) => {
          setPicking(false);
          setEditor({ n: Date.now(), plan: null, start: { title: t.title, notes: t.notes, exercises: t.exercises } });
        }}
      />
      {editor && (
        <WorkoutEditor
          key={editor.n}
          open
          kind="workout"
          editing={!!editor.plan}
          initial={editor.start}
          offerTemplate={!editor.plan && !editor.start}
          onClose={() => setEditor(null)}
          onSave={async (p, alsoTemplate) => {
            if (editor.plan) await workoutsApi.update(editor.plan.id, p);
            else await workoutsApi.create(memberId, { ...p, notes: p.notes ?? null, isActive: p.isActive ?? true });
            if (alsoTemplate) await adminTemplatesApi.create(p).catch((e) => message.warning(errMsg(e, 'Plan saved, but the template could not be saved.')));
            message.success(editor.plan ? 'Workout plan updated' : 'Workout plan created');
            load();
          }}
        />
      )}
    </section>
  );
}
