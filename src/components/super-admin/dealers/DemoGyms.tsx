'use client';

import { useState } from 'react';
import Link from 'next/link';
import { App } from 'antd';
import { Loader2, MonitorPlay, RotateCcw, Trash2 } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import apiClient from '@/lib/api/axiosClient';
import type { ApiResponse } from '@/types/api';
import type { DemoGymRow } from '@/types/demo';

const day = (iso: string | null) => (iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' }) : '—');

/** Every partner's demo gym. Made the first time a partner taps "Show the demo"; reset every night. */
export function DemoGyms() {
  const { message, modal } = App.useApp();
  const { data, loading, error, reload, setData } = useApi(async () => (await apiClient.get<ApiResponse<DemoGymRow[]>>('/api/v1/superadmin/demo-gyms')).data, []);
  const [busy, setBusy] = useState<string | null>(null);

  const reset = async (g: DemoGymRow) => {
    setBusy(g.id);
    try {
      await apiClient.post(`/api/v1/superadmin/demo-gyms/${g.id}`, { action: 'reset' }, { timeout: 120_000 });
      message.success('Sample data is back');
      reload();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const remove = (g: DemoGymRow) =>
    modal.confirm({
      title: `Delete the demo gym “${g.name}”?`,
      content: g.partner ? `${g.partner.name}’s next demo will create a fresh one (takes about 30 seconds).` : 'This demo gym and its sample data will be removed.',
      okText: 'Delete',
      okButtonProps: { danger: true },
      centered: true,
      onOk: async () => {
        try {
          await apiClient.delete(`/api/v1/superadmin/demo-gyms/${g.id}`, { timeout: 60_000 });
          setData((d) => (d ? d.filter((x) => x.id !== g.id) : d));
          message.success('Demo gym deleted');
        } catch (e) {
          message.error((e as Error).message);
        }
      },
    });

  return (
    <section className="g-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 shrink-0 rounded-xl bg-primary/10 text-primary-dark dark:text-primary flex items-center justify-center"><MonitorPlay className="w-5 h-5" /></span>
        <div>
          <h2 className="m-0 text-[16px] font-semibold text-gyment-text">Demo gyms</h2>
          <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">Each partner gets their own the first time they tap “Show the demo”. They aren’t customers and every one resets to the sample data at night.</p>
        </div>
      </div>

      {error && !data ? (
        <p className="m-0 mt-5 text-[13.5px] text-red-600">Couldn’t load demo gyms. <button type="button" onClick={reload} className="underline cursor-pointer">Try again</button></p>
      ) : loading && !data ? (
        <div className="mt-5 space-y-2">{[0, 1, 2].map((i) => <span key={i} className="g-bone block h-14 !rounded-2xl" />)}</div>
      ) : !data?.length ? (
        <p className="m-0 mt-5 text-[13.5px] text-gyment-muted">No demo gyms yet. One is made when a partner shows the demo for the first time.</p>
      ) : (
        <ul className="m-0 mt-5 p-0 list-none divide-y divide-gyment-text/[0.06]">
          {data.map((g) => (
            <li key={g.id} className="py-3 flex items-center gap-3">
              <div className="flex-1 min-w-0">
                <div className="text-[14px] font-semibold text-gyment-text truncate">{g.name}</div>
                <div className="text-[12.5px] text-gyment-muted truncate">
                  {g.partner ? <Link href={`/super-admin/dealers/${g.partner.id}`} className="text-primary-dark dark:text-primary">{g.partner.name} · {g.partner.code}</Link> : 'No partner'} · last reset {day(g.resetAt ?? g.createdAt)}
                </div>
              </div>
              {g.partner && (
                <div className="hidden sm:flex items-center gap-4 pr-2 text-right" title="Gyms shown the demo → gyms that signed up with this partner">
                  <span><span className="block text-[15px] font-bold tabular-nums text-gyment-text">{g.demosShown}</span><span className="block text-[11px] text-gyment-muted">demos</span></span>
                  <span><span className="block text-[15px] font-bold tabular-nums text-gyment-text">{g.signups}</span><span className="block text-[11px] text-gyment-muted">signed up</span></span>
                  <span><span className="block text-[15px] font-bold tabular-nums text-primary-dark dark:text-primary">{g.demosShown ? `${Math.round((Math.min(g.signups, g.demosShown) / g.demosShown) * 100)}%` : '—'}</span><span className="block text-[11px] text-gyment-muted">converted</span></span>
                </div>
              )}
              <button type="button" onClick={() => reset(g)} disabled={busy === g.id} className="h-9 px-3 rounded-full border border-gyment-text/[0.1] text-[12.5px] font-semibold text-gyment-text inline-flex items-center gap-1.5 hover:border-primary/40 cursor-pointer disabled:opacity-60">
                {busy === g.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />} Reset
              </button>
              <button type="button" onClick={() => remove(g)} aria-label={`Delete ${g.name}`} className="w-9 h-9 rounded-full text-gyment-muted hover:text-red-600 hover:bg-red-500/10 inline-flex items-center justify-center cursor-pointer">
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
