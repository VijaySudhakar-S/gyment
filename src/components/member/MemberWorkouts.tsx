'use client';

import React, { useEffect, useState } from 'react';
import { Dumbbell, ChevronDown } from 'lucide-react';
import { memberApi } from '@/lib/api/member/member.api';

interface Exercise {
  day: string;
  name: string;
  sets: number | null;
  reps: string;
  weight: string;
  restSec: number | null;
  notes: string;
}

/** Member's active workout plans; renders nothing if the gym's plan has no workouts. */
export function MemberWorkouts() {
  const [plans, setPlans] = useState<any[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  useEffect(() => {
    memberApi
      .getWorkouts()
      .then((res) => {
        const list = res.status && Array.isArray(res.data) ? res.data : [];
        setPlans(list);
        if (list[0]) setOpen(list[0].id);
      })
      .catch(() => setPlans(null)); // feature off or offline: hide the section
  }, []);

  if (plans === null) return null;

  return (
    <div className="bg-[#141C18] border border-stone-800 rounded-3xl p-5 shadow-lg">
      <div className="flex items-center justify-between mb-4">
        <h4 className="text-xs font-bold uppercase tracking-wider text-stone-300">My workouts</h4>
        <Dumbbell className="w-4 h-4 text-emerald-400" />
      </div>

      {plans.length === 0 ? (
        <p className="text-xs text-stone-500 py-3 text-center">Your trainer hasn’t added a workout plan yet.</p>
      ) : (
        <div className="space-y-2.5">
          {plans.map((p) => {
            const exercises: Exercise[] = Array.isArray(p.exercises) ? p.exercises : [];
            const days = Array.from(new Set(exercises.map((e) => e.day || 'Any day')));
            const isOpen = open === p.id;
            return (
              <div key={p.id} className="rounded-2xl bg-stone-900/60 border border-stone-800/60 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : p.id)}
                  className="w-full flex items-center justify-between gap-3 p-3.5 text-left cursor-pointer"
                >
                  <span>
                    <span className="block text-sm font-bold text-white">{p.title}</span>
                    <span className="block text-[11px] text-stone-400">
                      {exercises.length} exercises{p.trainer?.name ? ` · by ${p.trainer.name}` : ''}
                    </span>
                  </span>
                  <ChevronDown className={`w-4 h-4 text-stone-400 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-3.5 pb-3.5 space-y-3">
                    {p.notes && <p className="text-[12px] text-stone-400">{p.notes}</p>}
                    {days.map((d) => (
                      <div key={d}>
                        <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 mb-1.5">{d}</div>
                        <div className="space-y-1.5">
                          {exercises
                            .filter((e) => (e.day || 'Any day') === d)
                            .map((e, i) => (
                              <div key={i} className="flex items-start justify-between gap-3 rounded-xl bg-black/20 px-3 py-2">
                                <span className="min-w-0">
                                  <span className="block text-[13px] font-semibold text-white">{e.name}</span>
                                  {e.notes && <span className="block text-[11px] text-stone-500">{e.notes}</span>}
                                </span>
                                <span className="shrink-0 text-right text-[12px] text-stone-300 tabular-nums">
                                  {[e.sets ? `${e.sets} sets` : '', e.reps ? `${e.reps} reps` : '', e.weight].filter(Boolean).join(' · ')}
                                  {e.restSec ? <span className="block text-[10.5px] text-stone-500">rest {e.restSec}s</span> : null}
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
