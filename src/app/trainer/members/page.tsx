'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Search, Users, X } from 'lucide-react';
import { trainerApi } from '@/lib/api/trainer/trainer.api';
import { useTrainer } from '@/context/TrainerContext';
import { useDebounce } from '@/hooks/useDebounce';
import type { TrainerMemberList, TrainerMemberRow } from '@/types/trainer';
import { Card, Empty, ErrorLine, MemberRow, PageHeader, Pills, Rise, RowSkeleton, Stagger, ago, btnSoft, stagger } from '@/components/trainer/TrainerKit';

type Filter = 'all' | 'no_workout' | 'inactive';

export default function TrainerMembersPage() {
  return (
    <Suspense fallback={<RowSkeleton />}>
      <MembersInner />
    </Suspense>
  );
}

function MembersInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { me } = useTrainer();
  const initial = params?.get('filter');
  const [filter, setFilter] = useState<Filter>(initial === 'no_workout' || initial === 'inactive' ? initial : 'all');
  const [q, setQ] = useState('');
  const search = useDebounce(q.trim(), 350);
  const [list, setList] = useState<{ key: string; data: TrainerMemberList; items: TrainerMemberRow[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const key = `${filter}|${search}`;

  useEffect(() => {
    if (me && !me.features.workouts) router.replace('/trainer');
  }, [me, router]);

  useEffect(() => {
    let alive = true;
    trainerApi
      .members({ filter, search, page: 1, pageSize: 20 })
      .then((d) => alive && (setList({ key, data: d, items: d.items }), setError(null)))
      .catch((e) => alive && setError(e?.message || 'Could not load your members.'));
    return () => {
      alive = false;
    };
  }, [filter, search, key]);

  const loadMore = useCallback(async () => {
    if (!list) return;
    setMore(true);
    try {
      const d = await trainerApi.members({ filter, search, page: list.data.page + 1, pageSize: 20 });
      setList({ key, data: d, items: [...list.items, ...d.items] });
    } catch (e) {
      setError((e as Error)?.message || 'Could not load more members.');
    } finally {
      setMore(false);
    }
  }, [list, filter, search, key]);

  const loading = !list || list.key !== key;
  const c = list?.data.counts;

  return (
    <Stagger className="space-y-4">
      <PageHeader title="My members" subtitle={c ? `${c.all} member${c.all === 1 ? '' : 's'} assigned to you` : 'Members assigned to you'} />

      <Rise className="space-y-2.5">
        <label className="flex items-center gap-2.5 h-12 px-4 rounded-full bg-gyment-text/[0.045] focus-within:bg-transparent focus-within:ring-2 focus-within:ring-primary/40 transition">
          <Search className="w-4.5 h-4.5 text-gyment-muted shrink-0" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or code" className="flex-1 min-w-0 bg-transparent outline-none text-[15px] text-gyment-text placeholder:text-gyment-muted" />
          {q && (
            <button type="button" aria-label="Clear search" onClick={() => setQ('')} className="w-8 h-8 rounded-full flex items-center justify-center text-gyment-muted cursor-pointer"><X className="w-4 h-4" /></button>
          )}
        </label>
        <Pills
          id="members"
          value={filter}
          onChange={setFilter}
          items={[
            { key: 'all', label: 'All', count: c?.all },
            { key: 'no_workout', label: 'No workout', count: c?.noWorkout },
            { key: 'inactive', label: 'Not coming', count: c?.notComing },
          ]}
        />
      </Rise>

      <Rise>
        <Card>
          {error && !list ? (
            <ErrorLine text={error} />
          ) : loading ? (
            <RowSkeleton rows={6} />
          ) : list.items.length === 0 ? (
            <Empty
              icon={Users}
              title={search ? 'No matches' : filter === 'all' ? 'No members assigned yet' : 'Nobody here — nice work'}
              hint={filter === 'all' && !search ? 'The gym owner assigns members to you from the Members page.' : undefined}
            />
          ) : (
            <motion.div key={key} variants={stagger} initial="hidden" animate="show" className="divide-y divide-gyment-border">
              {list.items.map((m) => (
                <MemberRow
                  key={m.id}
                  m={{ ...m, mine: false }}
                  href={`/trainer/members/${m.id}`}
                  sub={`${m.activeWorkouts ? `${m.activeWorkouts} workout${m.activeWorkouts > 1 ? 's' : ''}` : 'no workout'} · ${ago(m.lastVisit).toLowerCase()}`}
                />
              ))}
            </motion.div>
          )}
          {error && list && <ErrorLine text={error} />}
        </Card>
      </Rise>

      {list && !loading && list.data.page < list.data.totalPages && (
        <div className="flex justify-center">
          <button type="button" onClick={loadMore} disabled={more} className={`${btnSoft} !h-11 px-6`}>{more ? 'Loading…' : `Show more (${list.data.total - list.items.length})`}</button>
        </div>
      )}
    </Stagger>
  );
}
