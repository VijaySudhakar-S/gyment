'use client';

import { useEffect, useState } from 'react';
import { applyDemoSession, demoApi, demoPass, rememberDemoGym } from '@/lib/demo/client';

/**
 * A demo link a partner sent to a gym owner. The pass is in the #hash (never sent to a
 * server log); it opens the owner's view of the demo gym on this phone for 24 hours.
 */
export default function DemoOpenPage() {
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    const t = setTimeout(async () => {
      const pass = new URLSearchParams(window.location.hash.slice(1)).get('p');
      history.replaceState(null, '', '/demo/open');
      if (!pass) {
        setError('This demo link isn’t complete. Ask your Gyment partner to send it again.');
        return;
      }
      demoPass.set(pass);
      try {
        const s = await demoApi.switchTo('GYM_ADMIN');
        rememberDemoGym(s.kind === 'staff' ? s.user.gymId : s.session.member.gymId);
        window.location.replace(applyDemoSession(s));
      } catch (e) {
        setError((e as Error).message || 'This demo link has expired. Ask your Gyment partner for a new one.');
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="min-h-dvh flex items-center justify-center bg-gyment-bg px-6 text-center">
      <p className="m-0 max-w-sm text-[15px] text-gyment-muted">{error ?? 'Opening your gym demo…'}</p>
    </div>
  );
}
