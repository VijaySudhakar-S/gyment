'use client';

import { motion } from 'framer-motion';
import type { GymAnalytics } from '@/types/analytics';
import { GYM_STATE_SEGMENTS } from '@/constants/superAdmin';
import { InfoTip } from '@/components/super-admin/analytics/Indicators';

/** Segmented status bar with a legend underneath. */
export function StatusBar({ parts }: { parts: { label: string; value: number; color: string; info?: string }[] }) {
  const total = parts.reduce((a, p) => a + p.value, 0);
  return (
    <div>
      <div className="flex h-3 rounded-full overflow-hidden bg-primary/10 gap-[2px]">
        {total > 0 &&
          parts
            .filter((p) => p.value > 0)
            .map((p) => (
              <motion.div key={p.label} initial={{ flexGrow: 0 }} animate={{ flexGrow: p.value }} transition={{ duration: 0.6 }} style={{ background: p.color, flexBasis: 0 }} title={`${p.label}: ${p.value}`} />
            ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {parts.map((p) => (
          <div key={p.label} className="inline-flex items-center gap-2 text-[13px]">
            <span className="w-2.5 h-2.5 rounded-full" style={{ background: p.color }} />
            <span className="text-gyment-muted">{p.label}</span>
            <span className="font-semibold text-gyment-text tabular-nums">{p.value}</span>
            {p.info && <InfoTip text={p.info} />}
          </div>
        ))}
      </div>
    </div>
  );
}

/** Active / trial / grace / suspended bar used on the dashboard and Reports. */
export function GymStatusBar({ state }: { state?: GymAnalytics['state'] | null }) {
  const values: Record<(typeof GYM_STATE_SEGMENTS)[number]['key'], number> = {
    active: state?.active ?? 0,
    trial: state?.trial ?? 0,
    grace: state?.grace ?? 0,
    suspended: state ? state.suspended + state.noPlan : 0,
  };
  return <StatusBar parts={GYM_STATE_SEGMENTS.map((s) => ({ label: s.label, value: values[s.key], color: s.color, info: s.info }))} />;
}
