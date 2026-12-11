'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { App, Popconfirm } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronDown, ClipboardList, Dumbbell, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useDebounce } from '@/hooks/useDebounce';
import type { TemplateApi, TrainerTemplate, TrainerTemplateList } from '@/types/trainer';
import { Card, Empty, ErrorLine, PageHeader, Rise, RowSkeleton, Stagger, btnRound, btnSoft, rise, stagger } from '@/components/trainer/TrainerKit';
import { ExerciseList } from '@/components/trainer/TemplateCard';
import { WorkoutEditor } from '@/components/trainer/WorkoutEditor';

/**
 * Shared workout templates: write a plan once, give it to any member in one tap.
 * Used by the trainer app (Templates tab) and the gym admin (Team → Templates) with their own `api`.
 */
export function TemplatesBoard({ api, inline = false }: { api: TemplateApi; inline?: boolean }) {
  const { message } = App.useApp();
  const [q, setQ] = useState('');
  const search = useDebounce(q.trim(), 300);
  const [list, setList] = useState<{ key: string; data: TrainerTemplateList; items: TrainerTemplate[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [editor, setEditor] = useState<{ n: number; t: TrainerTemplate | null } | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    api
      .list({ search, page: 1, pageSize: 20 })
      .then((d) => alive && (setList({ key: `${search}|${tick}`, data: d, items: d.items }), setError(null)))
      .catch((e) => alive && setError(e?.message || 'Could not load templates.'));
    return () => {
      alive = false;
    };
  }, [search, tick, api]);

  const reload = () => setTick((n) => n + 1);
  const loadMore = useCallback(async () => {
    if (!list) return;
    setMore(true);
    try {
      const d = await api.list({ search, page: list.data.page + 1, pageSize: 20 });
      setList({ ...list, data: d, items: [...list.items, ...d.items] });
    } catch (e) {
      setError((e as Error)?.message || 'Could not load more.');
    } finally {
      setMore(false);
    }
  }, [list, search, api]);

  const remove = async (t: TrainerTemplate) => {
    try {
      await api.remove(t.id);
      message.success('Template deleted.');
      reload();
    } catch (e) {
      message.error((e as Error)?.message || 'Could not delete.');
    }
  };

  const loading = !list || !list.key.startsWith(`${search}|`);
  return (
    <Stagger className="space-y-4">
      {inline ? (
        <div className="flex items-center justify-between gap-3">
          <p className="m-0 text-[13.5px] text-gyment-muted">Ready-made workout plans. Trainers and you can give them to any member in one tap.</p>
          <button type="button" className={`${btnSoft} !h-10 shrink-0`} onClick={() => setEditor({ n: Date.now(), t: null })}><Plus className="w-4 h-4" /> New template</button>
        </div>
      ) : (
      <PageHeader
        title="Templates"
        subtitle="Shared workout plans for your gym"
        action={<button type="button" aria-label="New template" className={btnRound} onClick={() => setEditor({ n: Date.now(), t: null })}><Plus className="w-5 h-5" /></button>}
      />
      )}

      <Rise>
        <label className="flex items-center gap-2.5 h-12 px-4 rounded-full bg-gyment-text/[0.045] focus-within:bg-transparent focus-within:ring-2 focus-within:ring-primary/40 transition">
          <Search className="w-4.5 h-4.5 text-gyment-muted shrink-0" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates" className="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-gyment-text placeholder:text-gyment-muted" />
          {q && <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted cursor-pointer"><X className="w-4 h-4" /></button>}
        </label>
      </Rise>

      <Rise>
        {error && !list ? (
          <Card><ErrorLine text={error} /></Card>
        ) : loading ? (
          <Card><RowSkeleton rows={3} /></Card>
        ) : list.items.length === 0 ? (
          <Card>
            <Empty
              icon={ClipboardList}
              title={search ? 'No matches' : 'No templates yet'}
              hint={search ? undefined : 'Make a plan once — like “Beginner – Fat loss” — and give it to any member in one tap.'}
              action={!search ? <button type="button" className={btnSoft} onClick={() => setEditor({ n: Date.now(), t: null })}><Plus className="w-4 h-4" /> Create a template</button> : undefined}
            />
          </Card>
        ) : (
          <motion.div variants={stagger} initial="hidden" animate="show" className="grid gap-3 md:grid-cols-2">
            {list.items.map((t) => (
              <TemplateTile key={t.id} t={t} onEdit={() => setEditor({ n: Date.now(), t })} onDelete={() => remove(t)} />
            ))}
          </motion.div>
        )}
        {error && list && <ErrorLine text={error} />}
      </Rise>

      {list && !loading && list.data.page < list.data.totalPages && (
        <div className="flex justify-center">
          <button type="button" onClick={loadMore} disabled={more} className={`${btnSoft} !h-11 px-6`}>{more ? 'Loading…' : 'Show more'}</button>
        </div>
      )}

      {editor && (
        <WorkoutEditor
          key={editor.n}
          open
          kind="template"
          editing={!!editor.t}
          initial={editor.t}
          onClose={() => setEditor(null)}
          onSave={async (p) => {
            if (editor.t) await api.update(editor.t.id, p);
            else await api.create(p);
            message.success(editor.t ? 'Template updated.' : 'Template saved.');
            reload();
          }}
        />
      )}
    </Stagger>
  );
}

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** One template as its own card: name, which days, how many exercises; tap to see the plan. */
function TemplateTile({ t, onEdit, onDelete }: { t: TrainerTemplate; onEdit: () => void; onDelete: () => void }) {
  const [open, setOpen] = useState(false);
  const days = [...new Set(t.exercises.map((x) => x.day))].sort((a, b) => (DAY_ORDER.indexOf(a) + 99) % 99 - (DAY_ORDER.indexOf(b) + 99) % 99);
  return (
    <motion.div variants={rise} className="g-card !rounded-[22px] overflow-hidden">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="w-full text-left p-3.5 flex items-start gap-3 cursor-pointer active:bg-gyment-text/[0.03]">
        <span className="w-11 h-11 rounded-2xl bg-primary/12 text-primary flex items-center justify-center shrink-0"><Dumbbell className="w-5 h-5" /></span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 min-w-0">
            <span className="truncate text-[15.5px] font-semibold text-gyment-text">{t.title}</span>
            {t.mine && <span className="shrink-0 h-5 px-1.5 rounded-md bg-primary/12 text-[10.5px] font-bold text-primary-dark dark:text-primary inline-flex items-center">Yours</span>}
          </div>
          <div className="mt-0.5 text-[12.5px] text-gyment-muted">{t.exercises.length} exercise{t.exercises.length === 1 ? '' : 's'}{!t.mine && t.createdBy ? ` · by ${t.createdBy}` : ''}</div>
          <div className="mt-2 flex flex-wrap gap-1">
            {days.map((d) => <span key={d} className="h-6 px-2 rounded-full bg-gyment-text/[0.05] text-[11.5px] font-semibold text-gyment-text inline-flex items-center">{d || 'Any day'}</span>)}
          </div>
        </div>
        <motion.span animate={{ rotate: open ? 180 : 0 }} className="mt-1 text-gyment-muted"><ChevronDown className="w-5 h-5" /></motion.span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }} className="overflow-hidden">
            <div className="px-4 pb-3 pt-0">
              <ExerciseList exercises={t.exercises} notes={t.notes} />
              {t.canEdit ? (
                <div className="mt-2.5 flex items-center gap-2">
                  <button type="button" className={`${btnSoft} flex-1 !h-9`} onClick={onEdit}><Pencil className="w-4 h-4" /> Edit</button>
                  <Popconfirm title="Delete this template?" description="Plans already given to members stay as they are." okText="Delete" okButtonProps={{ danger: true }} onConfirm={onDelete}>
                    <button type="button" aria-label="Delete template" className="w-9 h-9 rounded-full flex items-center justify-center text-red-600 bg-red-500/10 cursor-pointer active:scale-95"><Trash2 className="w-4 h-4" /></button>
                  </Popconfirm>
                </div>
              ) : (
                <p className="m-0 mt-3 text-[12.5px] text-gyment-muted">Use it from a member’s Workouts tab.</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
