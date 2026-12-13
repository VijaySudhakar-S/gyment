'use client';

import { useEffect, useState } from 'react';
import { tokenStorage } from '@/lib/auth/tokenStorage';

/**
 * Opens the read-only demo gym that a partner shows to gym owners.
 * The session arrives in the URL hash (never sent to the server) and is removed right away.
 */
export default function DemoHandoffPage() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const raw = new URLSearchParams(window.location.hash.slice(1)).get('s');
        history.replaceState(null, '', '/demo');
        if (!raw) throw new Error('missing');
        const s = JSON.parse(raw) as { token: string; refreshtoken: string; user: unknown };
        tokenStorage.setSession({ token: s.token, refreshToken: s.refreshtoken, user: s.user });
        window.location.replace('/dashboard');
      } catch {
        setError('This demo link has expired. Open the demo again from the partner app.');
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="min-h-dvh flex items-center justify-center bg-gyment-bg px-6 text-center">
      <p className="m-0 text-[15px] text-gyment-muted">{error ?? 'Opening the demo gym…'}</p>
    </div>
  );
}
