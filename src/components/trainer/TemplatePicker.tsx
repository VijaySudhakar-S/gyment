'use client';

import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ClipboardList, Search } from 'lucide-react';
import { ModalShell } from '@/components/shared/ModalShell';
import { trainerTemplatesApi } from '@/lib/api/trainer/trainer.api';
import { useDebounce } from '@/hooks/useDebounce';
import type { TemplateApi, TrainerTemplate, TrainerTemplateList } from '@/types/trainer';
import { Empty, ErrorLine, RowSkeleton, field, rise, stagger } from './TrainerKit';

/** Pick a shared template to start a member's workout plan from. */
export function TemplatePicker({ open, onClose, onPick, api = trainerTemplatesApi }: { open: boolean; onClose: () => void; onPick: (t: TrainerTemplate) => void; api?: TemplateApi }) {
  const [q, setQ] = useState('');
  const search = useDebounce(q.trim(), 300);
  const [res, setRes] = useState<{ key: string; data: TrainerTemplateList } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    api
      .list({ search, pageSize: 30 })
      .then((d) => alive && (setRes({ key: search, data: d }), setError(null)))
      .catch((e) => alive && setError(e?.message || 'Could not load templates.'));
    return () => {
      alive = false;
    };
  }, [open, search, api]);

  const loading = !res || res.key !== search;
  return (
    <ModalShell open={open} onClose={onClose} title="Start from a template" subtitle="You can change anything before saving." width={520}>
      <div className="space-y-3">
        <label className="relative block">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 text-gyment-muted" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search templates" className={`${field} pl-10`} />
        </label>
        {error ? (
          <ErrorLine text={error} />
        ) : loading ? (
          <RowSkeleton rows={3} />
        ) : res.data.items.length === 0 ? (
          <Empty icon={ClipboardList} title={search ? 'No matches' : 'No templates yet'} hint={search ? undefined : 'Create templates on the Templates tab.'} />
        ) : (
          <motion.ul variants={stagger} initial="hidden" animate="show" className="m-0 p-0 list-none space-y-2">
            {res.data.items.map((t) => (
              <motion.li key={t.id} variants={rise}>
                <button type="button" onClick={() => onPick(t)} className="w-full text-left rounded-2xl border border-gyment-border px-4 py-3 hover:border-primary/50 hover:bg-primary/[0.04] active:scale-[0.99] transition cursor-pointer">
                  <div className="text-[14.5px] font-semibold text-gyment-text">{t.title}</div>
                  <div className="text-[12.5px] text-gyment-muted">
                    {t.exercises.length} exercise{t.exercises.length === 1 ? '' : 's'}{t.createdBy ? ` · by ${t.mine ? 'you' : t.createdBy}` : ''}
                  </div>
                </button>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </ModalShell>
  );
}
