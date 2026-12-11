'use client';

import { useEffect, useRef } from 'react';
import { env } from '@/config/env';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import type { GymLiveEvent } from '@/types/realtime';

export function useLiveEvents(path: string, onEvent: (e: GymLiveEvent) => void, enabled = true) {
  const handler = useRef(onEvent);
  useEffect(() => { handler.current = onEvent; }, [onEvent]);

  useEffect(() => {
    if (!enabled) return;
    let ctrl: AbortController | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let tries = 0;
    let stopped = false;
    let connectedOnce = false;

    const connect = async () => {
      if (stopped || document.visibilityState === 'hidden') return;
      const token = tokenStorage.getToken();
      if (!token) return;
      ctrl = new AbortController();
      try {
        const res = await fetch(`${env.apiUrl}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'text/event-stream' }, signal: ctrl.signal, cache: 'no-store' });
        if (!res.ok || !res.body) throw new Error(String(res.status));
        tries = 0;
        if (connectedOnce) handler.current({ type: 'resync' });
        connectedOnce = true;
        const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
        let buf = '';
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += value;
          let cut: number;
          while ((cut = buf.indexOf('\n\n')) >= 0) {
            const block = buf.slice(0, cut);
            buf = buf.slice(cut + 2);
            const data = block.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n');
            if (data) { try { handler.current(JSON.parse(data) as GymLiveEvent); } catch { /* ignore bad frame */ } }
          }
        }
      } catch {
        if (ctrl?.signal.aborted) return;
      }
      if (stopped) return;
      tries += 1;
      timer = setTimeout(connect, Math.min(30_000, 2_000 * 2 ** Math.min(tries, 4)));
    };

    const onVis = () => {
      if (document.visibilityState === 'hidden') { ctrl?.abort(); clearTimeout(timer); }
      else { clearTimeout(timer); tries = 0; connect(); }
    };

    connect();
    document.addEventListener('visibilitychange', onVis);
    return () => { stopped = true; ctrl?.abort(); clearTimeout(timer); document.removeEventListener('visibilitychange', onVis); };
  }, [path, enabled]);
}
