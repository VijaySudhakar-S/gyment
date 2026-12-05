'use client';

import { useCallback, useEffect, useState } from 'react';

/**
 * Load data for a page/section.
 *   const { data, loading, error, reload, setData } = useApi(() => revenueApi.analytics(params), [params]);
 *
 * - `fn` returns the axios envelope `{ status, data }`; `data` is unwrapped.
 * - Re-runs when `deps` change (compared by JSON) or `reload()` is called.
 * - `onData` runs after each successful load (e.g. to sync a badge count).
 * - Stale responses (an older request finishing late) are ignored.
 * - `loading` is derived (no setState inside the effect body), so it is lint-clean.
 */
export function useApi<T>(fn: () => Promise<{ status: boolean; data?: T | null }>, deps: unknown[], onData?: (data: T) => void) {
  const [nonce, setNonce] = useState(0);
  const key = `${JSON.stringify(deps)}#${nonce}`;
  const [state, setState] = useState<{ key: string | null; data: T | null; error: Error | null }>({ key: null, data: null, error: null });

  useEffect(() => {
    let alive = true;
    fn()
      .then((r) => {
        if (!alive) return;
        setState((s) => ({ key, data: r.status && r.data != null ? r.data : s.data, error: r.status ? null : new Error('Request failed') }));
        if (r.status && r.data != null) onData?.(r.data);
      })
      .catch((e: unknown) => alive && setState((s) => ({ key, data: s.data, error: e instanceof Error ? e : new Error(String(e)) })));
    return () => {
      alive = false;
    };
    // `fn` / `onData` are intentionally not a dependency: callers pass an inline arrow; `deps` decide when to refetch.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = useCallback(() => setNonce((n) => n + 1), []);
  const setData = useCallback((updater: (d: T | null) => T | null) => setState((s) => ({ ...s, data: updater(s.data) })), []);

  return { data: state.data, error: state.key === key ? state.error : null, loading: state.key !== key, reload, setData };
}
