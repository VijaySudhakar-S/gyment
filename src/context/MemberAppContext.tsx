'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { memberAppApi, peekCache } from '@/lib/api/member/memberApp.api';
import type { MemberHome } from '@/types/memberApp';

interface Ctx {
  home: MemberHome | null;
  error: string | null;
  /** quiet refresh (no skeleton) */
  reload: () => Promise<void>;
}

const MemberAppContext = createContext<Ctx>({ home: null, error: null, reload: async () => {} });

/** Home data doubles as the app's "who am I / which features" — loaded once, refreshed on focus. */
export function MemberAppProvider({ children }: { children: React.ReactNode }) {
  const [home, setHome] = useState<MemberHome | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setHome(await memberAppApi.home());
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // show the last saved home at once (tabs + screen don't jump), then load the fresh one
    const t = setTimeout(() => {
      const saved = peekCache<MemberHome>('home');
      if (saved) setHome((h) => h ?? saved);
      void reload();
    }, 0);
    const onVis = () => document.visibilityState === 'visible' && reload();
    document.addEventListener('visibilitychange', onVis);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [reload]);

  return <MemberAppContext.Provider value={{ home, error, reload }}>{children}</MemberAppContext.Provider>;
}

export const useMemberApp = () => useContext(MemberAppContext);
