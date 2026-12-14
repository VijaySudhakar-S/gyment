'use client';

import { useEffect, useState } from 'react';
import { applyDemoSession, demoPass, rememberDemoGym } from '@/lib/demo/client';
import type { DemoOpenResult } from '@/types/demo';

/**
 * Opens a partner's demo gym. The session arrives in the URL hash (never sent to a server)
 * and is removed from the address bar right away.
 */
export default function DemoHandoffPage() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const raw = new URLSearchParams(window.location.hash.slice(1)).get('d');
        history.replaceState(null, '', '/demo');
        if (!raw) throw new Error('missing');
        const d = JSON.parse(raw) as DemoOpenResult;
        demoPass.set(d.pass);
        const gymId = d.session.kind === 'member' ? d.session.session.member.gymId : d.session.user.gymId;
        rememberDemoGym(gymId);
        window.location.replace(applyDemoSession(d.session));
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
