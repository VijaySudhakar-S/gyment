'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { trainerApi } from '@/lib/api/trainer/trainer.api';
import type { TrainerMe } from '@/types/trainer';

interface TrainerContextValue {
  me: TrainerMe | null;
  loading: boolean;
  /** Blocking problem (plan has no trainers, profile missing, inactive …) */
  error: { message: string; code: string | null } | null;
  refresh: () => Promise<void>;
}

const Ctx = createContext<TrainerContextValue | undefined>(undefined);

export function TrainerProvider({ children }: { children: React.ReactNode }) {
  const [me, setMe] = useState<TrainerMe | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<TrainerContextValue['error']>(null);

  const refresh = useCallback(async () => {
    try {
      const m = await trainerApi.me();
      setMe(m);
      setError(null);
    } catch (e) {
      const err = e as { message?: string; code?: string | null };
      setError({ message: err?.message || 'Could not load your trainer account.', code: err?.code ?? null });
      // access was taken away (plan, inactive, removed) → lock the app; a network blip keeps what's on screen
      if (err?.code && ['FEATURE_NOT_IN_PLAN', 'TRAINER_INACTIVE', 'NO_TRAINER_PROFILE', 'NO_SUBSCRIPTION', 'NOT_TRAINER'].includes(err.code)) setMe(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    // pick up plan / permission changes made by the gym owner or super admin
    const onShow = () => document.visibilityState === 'visible' && void refresh();
    document.addEventListener('visibilitychange', onShow);
    const every = setInterval(() => void refresh(), 120_000);
    return () => {
      clearTimeout(t);
      clearInterval(every);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [refresh]);

  return <Ctx.Provider value={{ me, loading, error, refresh }}>{children}</Ctx.Provider>;
}

export function useTrainer() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useTrainer must be used inside TrainerProvider');
  return v;
}
