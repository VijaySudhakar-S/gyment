'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { App, Popconfirm, Switch } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, CheckCircle2, ClipboardList, Dumbbell, HeartPulse, NotebookPen, Pencil, Phone, Plus, Siren, Target, Trash2 } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { trainerApi } from '@/lib/api/trainer/trainer.api';
import { useTrainer } from '@/context/TrainerContext';
import type { TrainerMemberDetail, TrainerWorkout } from '@/types/trainer';
import { AnimatedTitle, Avatar, Card, Empty, MembershipBadge, Pills, Rise, Section, Stagger, ago, btnGhost, btnPrimary, btnSoft, field, fmtDate, rise, stagger } from '@/components/trainer/TrainerKit';
import { WorkoutEditor, type EditorStart } from '@/components/trainer/WorkoutEditor';
import { TemplatePicker } from '@/components/trainer/TemplatePicker';
import { ExerciseList, ExpandRow } from '@/components/trainer/TemplateCard';
import { ProgressSection } from '@/components/trainer/ProgressSection';
import { ModalShell } from '@/components/shared/ModalShell';
import { type MessageLang, trainerMessages, waTo, workoutPlanText } from '@/lib/share/workoutMessages';
import { CheckInCalendar } from '@/components/gym-admin/member-profile/VisitCalendar';

type Tab = 'overview' | 'workouts' | 'logs' | 'progress' | 'notes';

export default function TrainerMemberPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const { me } = useTrainer();
  const { message } = App.useApp();
  const [m, setM] = useState<TrainerMemberDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [checking, setChecking] = useState(false);
  const [msgOpen, setMsgOpen] = useState(false);

  const load = useCallback(() => {
    trainerApi
      .member(id)
      .then((d) => (setM(d), setError(null)))
      .catch((e) => setError(e?.message || 'Could not load this member.'));
  }, [id]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  if (error && !m) {
    return (
      <div className="space-y-4">
        <BackLink />
        <Card className="p-8 text-center text-[14px] text-gyment-muted">{error}</Card>
      </div>
    );
  }
  if (!m) {
    return (
      <div className="space-y-4">
        <span className="g-bone block h-6 w-28" />
        <span className="g-bone block h-44 !rounded-[28px]" />
        <span className="g-bone block h-11 !rounded-full" />
        <span className="g-bone block h-64 !rounded-[22px]" />
      </div>
    );
  }

  const checkIn = async () => {
    setChecking(true);
    try {
      await trainerApi.checkIn(m.id);
      message.success(`${m.name.split(' ')[0]} is checked in.`);
      load();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not check in.');
    } finally {
      setChecking(false);
    }
  };

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'workouts', label: 'Workouts' },
    ...(me?.features.logging && m.logs ? [{ key: 'logs' as const, label: 'Logs' }] : []),
    ...(me?.features.progress && m.measurements ? [{ key: 'progress' as const, label: 'Progress' }] : []),
    { key: 'notes', label: 'Notes' },
  ];

  return (
    <Stagger className="space-y-4">
      <BackLink />

      {/* hero */}
      <Rise>
        <div className="relative overflow-hidden rounded-[28px] bg-primary/[0.14] dark:bg-primary/[0.12] border border-primary/15 p-5">
          <motion.div aria-hidden className="absolute -top-16 -right-10 w-52 h-52 rounded-full bg-[radial-gradient(circle,rgba(47,174,104,0.3)_0%,transparent_70%)]" animate={{ x: [0, -60, 0], y: [0, 30, 0] }} transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }} />
          <div aria-hidden className="absolute -left-14 -bottom-20 w-48 h-48 rounded-full border-[22px] border-primary/10" />
          <div className="relative flex items-start gap-3.5">
            <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 20 }}>
              <Avatar name={m.name} src={m.avatar} size={56} />
            </motion.div>
            <div className="min-w-0 flex-1">
              <h1 className="m-0 text-[21px] font-bold tracking-[-0.025em] leading-tight text-gyment-text break-words"><AnimatedTitle text={m.name} /></h1>
              <div className="mt-0.5 text-[13px] text-gyment-muted">
                {[m.memberCode, m.age ? `${m.age} yrs` : null, m.gender === 'MALE' ? 'Male' : m.gender === 'FEMALE' ? 'Female' : 'Other'].filter(Boolean).join(' · ')}
              </div>
            </div>
            {m.phone && (
              <div className="flex gap-2 shrink-0">
                <a href={`tel:${m.phone}`} aria-label="Call" className="w-10 h-10 rounded-full bg-white/85 dark:bg-white/10 text-primary-dark dark:text-primary flex items-center justify-center active:scale-95 transition-transform"><Phone className="w-[18px] h-[18px]" /></a>
                <button type="button" onClick={() => setMsgOpen(true)} aria-label="Message on WhatsApp" className="w-10 h-10 rounded-full bg-white/85 dark:bg-white/10 flex items-center justify-center active:scale-95 transition-transform cursor-pointer"><WhatsAppIcon className="w-[19px] h-[19px]" /></button>
              </div>
            )}
          </div>

          <div className="relative mt-3 flex items-center gap-2 flex-wrap">
            <MembershipBadge state={m.membership} />
            {me?.features.streaks && m.checkIns.streak >= 2 && (
              <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="h-6 px-2.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[12px] font-semibold inline-flex items-center gap-1">
                🔥 {m.checkIns.streak}-day streak
              </motion.span>
            )}
            {m.planName && <span className="h-6 px-2.5 rounded-full bg-white/70 dark:bg-white/10 text-[12px] text-gyment-text inline-flex items-center">{m.planName}{m.planEnds ? ` · till ${fmtDate(m.planEnds)}` : ''}</span>}
          </div>

          <div className="relative mt-4 grid grid-cols-3 rounded-2xl bg-white/75 dark:bg-white/[0.06] divide-x divide-gyment-border">
            <Stat label="Last visit" value={ago(m.lastVisit)} />
            <Stat label="Check-ins (30 days)" value={String(m.visits30)} />
            <Stat label="Joined" value={fmtDate(m.joinedDate)} />
          </div>

          {me?.can.checkIn && (
            <div className="relative mt-3">
              {m.checkedInToday ? (
                <span className="w-full h-11 rounded-full bg-white/75 dark:bg-white/10 text-primary-dark dark:text-primary text-[13.5px] font-semibold inline-flex items-center justify-center gap-1.5"><CheckCircle2 className="w-4.5 h-4.5" /> Checked in today</span>
              ) : (
                <button type="button" onClick={checkIn} disabled={checking} className={`${btnPrimary} w-full`}><CheckCircle2 className="w-4.5 h-4.5" /> {checking ? 'Checking in…' : 'Check in for today'}</button>
              )}
            </div>
          )}
        </div>
      </Rise>

      <Rise>
        <Pills id="member-tabs" value={tab} onChange={setTab} items={tabs} />
      </Rise>

      {m.phone && me && <MessageSheet open={msgOpen} onClose={() => setMsgOpen(false)} m={m} gymName={me.gym.name} trainerName={me.trainer.name} />}

      <AnimatePresence mode="wait">
        <motion.div key={tab} variants={{ hidden: { opacity: 0, x: 14 }, show: { opacity: 1, x: 0, transition: { duration: 0.25, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.05 } } }} initial="hidden" animate="show" exit={{ opacity: 0, x: -14, transition: { duration: 0.15 } }}>
          {tab === 'overview' && <Overview m={m} onSaved={load} />}
          {tab === 'workouts' && <Workouts m={m} onChange={load} />}
          {tab === 'logs' && m.logs && <Logs days={m.logs} />}
          {tab === 'progress' && m.measurements && <ProgressSection memberId={m.id} items={m.measurements} onChange={load} />}
          {tab === 'notes' && <Notes member={m} onChange={load} />}
        </motion.div>
      </AnimatePresence>
    </Stagger>
  );
}

function BackLink() {
  return (
    <Rise>
      <Link href="/trainer/members" className="inline-flex items-center gap-1.5 h-9 pr-3 text-[13.5px] font-semibold text-gyment-muted hover:text-gyment-text">
        <ArrowLeft className="w-4.5 h-4.5" /> My members
      </Link>
    </Rise>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-2 py-3 text-center min-w-0">
      <div className="text-[15px] font-bold text-gyment-text truncate">{value}</div>
      <div className="mt-0.5 text-[11px] text-gyment-muted leading-tight">{label}</div>
    </div>
  );
}

/* ───────── overview ───────── */

function Overview({ m, onSaved }: { m: TrainerMemberDetail; onSaved: () => void }) {
  const { me } = useTrainer();
  const [edit, setEdit] = useState<'goal' | 'health' | null>(null);
  return (
    <div className="grid gap-4 lg:grid-cols-2 lg:items-start">
      <Section title="Goal & health">
        <div className="divide-y divide-gyment-border">
          <InfoRow icon={Target} label="Goal" text={m.goal} empty="No goal yet" onEdit={() => setEdit('goal')} />
          <InfoRow icon={HeartPulse} label="Health notes" text={m.medicalNotes} empty="No health notes" warn={!!m.medicalNotes} onEdit={me?.can.editHealth ? () => setEdit('health') : undefined} />
          {(m.emergencyName || m.emergencyPhone) && (
            <InfoRow icon={Siren} label="Emergency contact" text={[m.emergencyName, m.emergencyPhone].filter(Boolean).join(' · ')} empty="" />
          )}
        </div>
      </Section>
      <Rise>
        <Card className="p-4">
          <CheckInCalendar days={m.visitDays} thisMonth={m.checkIns.thisMonth} perWeek={m.checkIns.perWeek} streak={m.checkIns.streak} />
        </Card>
      </Rise>
      {edit && <EditText key={edit} m={m} which={edit} onClose={() => setEdit(null)} onSaved={onSaved} />}
    </div>
  );
}

function InfoRow({ icon: Icon, label, text, empty, warn, onEdit }: { icon: React.ComponentType<{ className?: string }>; label: string; text: string | null; empty: string; warn?: boolean; onEdit?: () => void }) {
  return (
    <div className="flex gap-3 px-4 py-3.5">
      <span className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${warn ? 'bg-red-500/10 text-red-600 dark:text-red-400' : 'bg-primary/10 text-primary'}`}><Icon className="w-4.5 h-4.5" /></span>
      <div className="min-w-0 flex-1">
        <div className="text-[12px] font-medium text-gyment-muted">{label}</div>
        <div className={`text-[14px] whitespace-pre-line break-words ${text ? 'text-gyment-text' : 'text-gyment-muted'}`}>{text || empty}</div>
      </div>
      {onEdit && (
        <button type="button" onClick={onEdit} aria-label={`Edit ${label.toLowerCase()}`} className="w-9 h-9 rounded-xl flex items-center justify-center text-gyment-muted hover:bg-gyment-text/[0.05] cursor-pointer shrink-0">
          <Pencil className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

function EditText({ m, which, onClose, onSaved }: { m: TrainerMemberDetail; which: 'goal' | 'health'; onClose: () => void; onSaved: () => void }) {
  const { message } = App.useApp();
  const [v, setV] = useState((which === 'goal' ? m.goal : m.medicalNotes) ?? '');
  const [saving, setSaving] = useState(false);
  const save = async () => {
    setSaving(true);
    try {
      await trainerApi.updateMember(m.id, which === 'goal' ? { goal: v } : { medicalNotes: v });
      message.success('Saved.');
      onSaved();
      onClose();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not save.');
    } finally {
      setSaving(false);
    }
  };
  return (
    <ModalShell
      open
      onClose={onClose}
      width={480}
      title={which === 'goal' ? 'Member’s goal' : 'Health notes'}
      subtitle={which === 'goal' ? 'What they want to achieve, e.g. Lose 5 kg by March.' : 'Injuries, conditions or anything to be careful about.'}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={btnGhost} onClick={onClose}>Cancel</button>
          <button type="button" className={`${btnPrimary} !h-10`} onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
        </div>
      }
    >
      <textarea autoFocus value={v} onChange={(e) => setV(e.target.value)} maxLength={which === 'goal' ? 200 : 1000} rows={which === 'goal' ? 3 : 6} className={`${field} h-auto py-3 resize-none`} />
      <div className="mt-1 text-right text-[11.5px] text-gyment-muted tabular-nums">{v.length}/{which === 'goal' ? 200 : 1000}</div>
    </ModalShell>
  );
}

/* ───────── workouts ───────── */

function Workouts({ m, onChange }: { m: TrainerMemberDetail; onChange: () => void }) {
  const { message } = App.useApp();
  const { me } = useTrainer();
  const [editor, setEditor] = useState<{ n: number; workout: TrainerWorkout | null; start: EditorStart | null } | null>(null);
  const [picking, setPicking] = useState(false);

  const save = async (w: TrainerWorkout | null, p: Parameters<typeof trainerApi.createWorkout>[1], alsoTemplate: boolean) => {
    if (w) await trainerApi.updateWorkout(w.id, p);
    else await trainerApi.createWorkout(m.id, p);
    if (alsoTemplate) {
      try {
        await trainerApi.createTemplate(p);
      } catch (e) {
        message.warning((e as Error)?.message || 'Plan saved, but the template could not be saved.');
      }
    }
    message.success(w ? 'Workout plan updated.' : alsoTemplate ? 'Plan created and saved as a template.' : 'Workout plan created.');
    onChange();
  };
  const toggle = async (w: TrainerWorkout, isActive: boolean) => {
    try {
      await trainerApi.updateWorkout(w.id, { isActive });
      onChange();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not update the plan.');
    }
  };
  const remove = async (w: TrainerWorkout) => {
    try {
      await trainerApi.deleteWorkout(w.id);
      message.success('Workout plan deleted.');
      onChange();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not delete the plan.');
    }
  };

  const actions = (
    <div className="flex gap-1.5">
      <button type="button" className={btnGhost} onClick={() => setPicking(true)}><ClipboardList className="w-4 h-4" /> <span className="hidden sm:inline">From template</span><span className="sm:hidden">Template</span></button>
      <button type="button" className={btnSoft} onClick={() => setEditor({ n: Date.now(), workout: null, start: null })}><Plus className="w-4 h-4" /> New</button>
    </div>
  );

  return (
    <Section title="Workout plans" action={actions}>
      {m.workouts.length === 0 ? (
        <Empty icon={Dumbbell} title="No workout plan yet" hint="Create one or start from a template — the member sees it in their app." />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="divide-y divide-gyment-border">
          {m.workouts.map((w) => (
            <motion.div key={w.id} variants={rise}>
              <ExpandRow
                dim={!w.isActive}
                title={w.title}
                meta={`${w.exercises.length} exercise${w.exercises.length === 1 ? '' : 's'} · updated ${fmtDate(w.updatedAt)}${w.trainerName ? ` · ${w.trainerName}` : ''}`}
                badge={<span className={`shrink-0 h-5 px-1.5 rounded-md text-[10.5px] font-bold inline-flex items-center ${w.isActive ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300' : 'bg-gyment-text/[0.06] text-gyment-muted'}`}>{w.isActive ? 'Active' : 'Off'}</span>}
              >
                <ExerciseList exercises={w.exercises} notes={w.notes} />
                <div className="mt-3 flex items-center gap-2 flex-wrap">
                  <button type="button" className={btnSoft} onClick={() => setEditor({ n: Date.now(), workout: w, start: w })}><Pencil className="w-4 h-4" /> Edit</button>
                  <a
                    href={waTo(m.phone, workoutPlanText({ firstName: m.name.split(' ')[0], gymName: me?.gym.name ?? '', trainerName: me?.trainer.name, title: w.title, notes: w.notes, exercises: w.exercises }))}
                    target="_blank"
                    rel="noreferrer"
                    className={btnSoft}
                  >
                    <WhatsAppIcon className="w-4 h-4" /> Share
                  </a>
                  <label className="inline-flex items-center gap-2 h-9 px-3 rounded-full bg-gyment-text/[0.04] text-[13px] font-medium text-gyment-text cursor-pointer">
                    <Switch size="small" checked={w.isActive} onChange={(v) => toggle(w, v)} /> Show to member
                  </label>
                  <Popconfirm title="Delete this workout plan?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => remove(w)}>
                    <button type="button" className={`${btnGhost} !text-red-600`}><Trash2 className="w-4 h-4" /> Delete</button>
                  </Popconfirm>
                </div>
              </ExpandRow>
            </motion.div>
          ))}
        </motion.div>
      )}

      <TemplatePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(t) => {
          setPicking(false);
          setEditor({ n: Date.now(), workout: null, start: { title: t.title, notes: t.notes, exercises: t.exercises } });
        }}
      />
      {editor && (
        <WorkoutEditor
          key={editor.n}
          open
          kind="workout"
          editing={!!editor.workout}
          initial={editor.start}
          offerTemplate={!editor.workout && !editor.start}
          onClose={() => setEditor(null)}
          onSave={(p, alsoTemplate) => save(editor.workout, p, alsoTemplate)}
        />
      )}
    </Section>
  );
}

/* ───────── notes ───────── */

function Notes({ member, onChange }: { member: TrainerMemberDetail; onChange: () => void }) {
  const { message } = App.useApp();
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const add = async () => {
    if (!text.trim()) return;
    setSaving(true);
    try {
      await trainerApi.addNote(member.id, text.trim());
      setText('');
      onChange();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not save the note.');
    } finally {
      setSaving(false);
    }
  };
  const remove = async (noteId: string) => {
    try {
      await trainerApi.deleteNote(member.id, noteId);
      onChange();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not delete the note.');
    }
  };
  return (
    <Section title="Coach notes">
      <div className="p-3 flex gap-2 items-end border-b border-gyment-border">
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a note — e.g. knee pain, go light on squats" maxLength={1000} rows={2} className={`${field} h-auto py-2.5 resize-none`} />
        <button type="button" className={`${btnPrimary} !h-11 shrink-0`} onClick={add} disabled={saving || !text.trim()}>{saving ? '…' : 'Add'}</button>
      </div>
      {member.notes.length === 0 ? (
        <Empty icon={NotebookPen} title="No notes yet" hint="Only trainers and the gym team see these." />
      ) : (
        <motion.div variants={stagger} initial="hidden" animate="show" className="divide-y divide-gyment-border">
          <AnimatePresence initial={false}>
            {member.notes.map((n) => (
              <motion.div key={n.id} variants={rise} exit={{ opacity: 0, height: 0 }} className="px-4 py-3 flex gap-3">
                <div className="min-w-0 flex-1">
                  <p className="m-0 text-[14px] text-gyment-text whitespace-pre-line break-words">{n.body}</p>
                  <div className="mt-1 text-[12px] text-gyment-muted">{[n.authorName, fmtDate(n.createdAt, true)].filter(Boolean).join(' · ')}</div>
                </div>
                {n.mine && (
                  <Popconfirm title="Delete this note?" okText="Delete" okButtonProps={{ danger: true }} onConfirm={() => remove(n.id)}>
                    <button type="button" aria-label="Delete note" className="w-9 h-9 rounded-xl flex items-center justify-center text-gyment-muted hover:text-red-600 hover:bg-red-500/10 cursor-pointer shrink-0"><Trash2 className="w-4 h-4" /></button>
                  </Popconfirm>
                )}
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </Section>
  );
}

/* ───────── WhatsApp ready messages ───────── */

function MessageSheet({ open, onClose, m, gymName, trainerName }: { open: boolean; onClose: () => void; m: TrainerMemberDetail; gymName: string; trainerName: string }) {
  const [now] = useState(() => Date.now());
  // remembered per phone, so a trainer who writes in Tamil doesn't switch every time
  const [lang, setLangState] = useState<MessageLang>(() => {
    try { return localStorage.getItem('gyment_msg_lang') === 'ta' ? 'ta' : 'en'; } catch { return 'en'; }
  });
  const setLang = (l: MessageLang) => {
    setLangState(l);
    try { localStorage.setItem('gyment_msg_lang', l); } catch { /* ignore */ }
  };
  const away = m.lastVisit ? Math.floor((now - new Date(m.lastVisit).getTime()) / 86_400_000) : null;
  const items = trainerMessages({
    firstName: m.name.split(' ')[0],
    gymName,
    trainerName,
    awayDays: away && away >= 2 ? away : null,
    planEnds: m.membership === 'expiring' && m.planEnds ? fmtDate(m.planEnds) : null,
  }, lang);
  return (
    <ModalShell open={open} onClose={onClose} width={460} title={`Message ${m.name.split(' ')[0]}`} subtitle="Pick a message — it opens in WhatsApp so you can change it before sending.">
      <div className="mb-3 inline-flex p-1 rounded-full bg-gyment-text/[0.05]" role="tablist" aria-label="Message language">
        {([['en', 'English'], ['ta', 'தமிழ்']] as const).map(([k, l]) => (
          <button key={k} type="button" role="tab" aria-selected={lang === k} onClick={() => setLang(k)} className={`h-8 px-4 rounded-full text-[13px] font-semibold cursor-pointer transition-colors ${lang === k ? 'bg-white dark:bg-white/10 text-gyment-text shadow-sm' : 'text-gyment-muted'}`}>{l}</button>
        ))}
      </div>
      <motion.ul key={lang} initial="hidden" animate="show" variants={stagger} className="m-0 p-0 list-none space-y-2">
        {items.map((x) => (
          <motion.li key={x.key} variants={rise}>
            <a href={waTo(m.phone, x.text)} target="_blank" rel="noreferrer" onClick={onClose} className="block rounded-2xl border border-gyment-border px-4 py-3 hover:border-primary/50 hover:bg-primary/[0.04] active:scale-[0.99] transition">
              <div className="text-[14px] font-semibold text-gyment-text">{x.label}</div>
              <div className="mt-0.5 text-[12.5px] text-gyment-muted line-clamp-2">{x.text}</div>
            </a>
          </motion.li>
        ))}
        <motion.li variants={rise}>
          <a href={waTo(m.phone, '')} target="_blank" rel="noreferrer" onClick={onClose} className="flex items-center justify-center gap-2 h-11 rounded-full text-[13.5px] font-semibold text-primary-dark dark:text-primary hover:bg-primary/10">
            <WhatsAppIcon className="w-4 h-4" /> Just open the chat
          </a>
        </motion.li>
      </motion.ul>
    </ModalShell>
  );
}

/* ───────── logs (plan: workout_logging) ───────── */

function Logs({ days }: { days: NonNullable<TrainerMemberDetail['logs']> }) {
  return (
    <Section title="What they logged" action={<span className="text-[12.5px] text-gyment-muted">last 30 days</span>}>
      {days.length === 0 ? (
        <Empty icon={Dumbbell} title="Nothing logged yet" hint="When the member ticks exercises in their app, they show up here." />
      ) : (
        <motion.ul variants={stagger} initial="hidden" animate="show" className="m-0 p-3 list-none space-y-2">
          {days.map((d) => (
            <motion.li key={d.day} variants={rise} className="flex gap-3 rounded-2xl bg-gyment-text/[0.03] px-3 py-2.5">
              <div className="w-12 shrink-0 text-center">
                <div className="text-[17px] font-bold leading-none text-gyment-text">{d.day.slice(8)}</div>
                <div className="text-[11px] text-gyment-muted">{new Date(`${d.day}T12:00:00+05:30`).toLocaleDateString('en-IN', { month: 'short', weekday: 'short' })}</div>
              </div>
              <ul className="m-0 p-0 list-none flex-1 min-w-0">
                {d.items.map((x, i) => (
                  <li key={i} className="flex items-baseline justify-between gap-2 py-0.5">
                    <span className="truncate text-[13.5px] text-gyment-text">{x.exercise}</span>
                    <span className="shrink-0 text-[12px] text-gyment-muted tabular-nums">{[x.sets ? `${x.sets}×${x.reps ?? '—'}` : x.reps, x.weight].filter(Boolean).join(' · ')}</span>
                  </li>
                ))}
              </ul>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </Section>
  );
}
