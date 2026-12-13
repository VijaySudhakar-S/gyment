'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { App } from 'antd';
import { Handshake, Pencil } from 'lucide-react';
import { useApi } from '@/hooks/useApi';
import { dealersApi } from '@/lib/api/superadmin/dealers.api';

/** Gym page: which partner brought this gym (and change / remove the link). */
export function GymPartnerCard({ gymId }: { gymId: string }) {
  const { message } = App.useApp();
  const { data, loading, reload } = useApi(() => dealersApi.gymDealer(gymId), [gymId]);
  const [edit, setEdit] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async (value: string) => {
    setBusy(true);
    try {
      const r = await dealersApi.linkGym(gymId, value);
      message.success(r.data?.dealer ? `Linked to ${r.data.dealer.name}. Only payments from now earn commission.` : 'Partner removed');
      setEdit(false);
      reload();
    } catch (e) {
      message.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  if (loading && data === null) return null;
  return (
    <div className="g-card !rounded-[22px] p-4 flex flex-wrap items-center gap-3">
      <span className="w-10 h-10 rounded-xl bg-primary/10 text-primary-dark dark:text-primary flex items-center justify-center"><Handshake className="w-5 h-5" /></span>
      {edit ? (
        <div className="flex-1 flex flex-wrap gap-2">
          <input autoFocus value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Partner code, e.g. GYM-RAVI24" className="flex-1 min-w-[180px] h-10 px-3 rounded-xl border border-gyment-text/10 bg-white/80 dark:bg-white/[0.04] text-[14px] font-mono outline-none focus:border-primary" />
          <button type="button" disabled={busy || !code.trim()} onClick={() => save(code)} className="h-10 px-4 rounded-xl bg-primary text-white text-[13.5px] font-semibold cursor-pointer disabled:opacity-50">Save</button>
          {data && <button type="button" disabled={busy} onClick={() => save('')} className="h-10 px-3 rounded-xl text-red-600 hover:bg-red-500/10 text-[13.5px] font-semibold cursor-pointer">Remove</button>}
          <button type="button" onClick={() => setEdit(false)} className="h-10 px-3 rounded-xl text-gyment-muted text-[13.5px] font-semibold cursor-pointer">Cancel</button>
        </div>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <div className="text-[12.5px] text-gyment-muted">Brought by partner</div>
            {data ? (
              <Link href={`/super-admin/dealers/${data.id}`} className="text-[14.5px] font-semibold !text-gyment-text hover:!text-primary">{data.name} <span className="font-mono text-[12.5px] text-gyment-muted">({data.code})</span></Link>
            ) : (
              <div className="text-[14px] text-gyment-text">No partner — signed up directly</div>
            )}
          </div>
          <button type="button" onClick={() => { setCode(data?.code ?? ''); setEdit(true); }} aria-label="Change partner" className="h-9 px-3 rounded-xl text-[13px] font-semibold text-gyment-muted hover:text-primary hover:bg-primary/10 inline-flex items-center gap-1.5 cursor-pointer"><Pencil className="w-3.5 h-3.5" /> {data ? 'Change' : 'Link a partner'}</button>
        </>
      )}
    </div>
  );
}
