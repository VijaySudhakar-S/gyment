'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { App, Select } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Download, FileSpreadsheet, Loader2, Upload, X } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { useApi } from '@/hooks/useApi';
import { usePermissions } from '@/hooks/usePermissions';
import { membershipPlansApi } from '@/lib/api/gymadmin/membershipPlans.api';
import { memberImportApi } from '@/lib/api/gymadmin/memberImport.api';
import { norm, readSheet, toIsoDate, type Sheet } from '@/lib/import/readSheet';
import { fmtMoney } from '@/lib/formatters';
import type { ImportResponse, ImportRow } from '@/types/memberImport';

type Field = 'name' | 'phone' | 'gender' | 'plan' | 'startDate' | 'endDate' | 'due' | 'joinDate' | 'email' | 'address' | 'notes';
const FIELDS: { key: Field; label: string; hint: string; required?: boolean; guess: string[] }[] = [
  { key: 'name', label: 'Name', hint: 'Full name', required: true, guess: ['name', 'membername', 'fullname', 'customer', 'member'] },
  { key: 'phone', label: 'Mobile', hint: '10-digit number', required: true, guess: ['mobile', 'phone', 'phoneno', 'mobileno', 'contact', 'number', 'cell', 'whatsapp'] },
  { key: 'plan', label: 'Plan', hint: 'e.g. Monthly, Quarterly', guess: ['plan', 'package', 'membership', 'scheme', 'type'] },
  { key: 'endDate', label: 'Plan ends on', hint: 'Expiry date', guess: ['end', 'enddate', 'expiry', 'expirydate', 'validtill', 'validupto', 'till', 'expires', 'renewaldate', 'duedate'] },
  { key: 'startDate', label: 'Plan started on', hint: 'Start date', guess: ['start', 'startdate', 'from', 'planstart', 'paiddate', 'renewedon'] },
  { key: 'due', label: 'Amount still due', hint: '₹ they still owe', guess: ['due', 'balance', 'pending', 'amountdue', 'balanceamount', 'dues', 'outstanding'] },
  { key: 'joinDate', label: 'Joined on', hint: 'First joined the gym', guess: ['joined', 'joindate', 'joiningdate', 'doj', 'dateofjoining', 'admission', 'admissiondate'] },
  { key: 'gender', label: 'Gender', hint: 'M / F', guess: ['gender', 'sex'] },
  { key: 'email', label: 'Email', hint: '', guess: ['email', 'mail', 'emailid'] },
  { key: 'address', label: 'Address', hint: '', guess: ['address', 'area', 'location', 'city'] },
  { key: 'notes', label: 'Notes', hint: '', guess: ['notes', 'note', 'remarks', 'comment', 'comments'] },
];
const SAMPLE = 'Name,Mobile,Gender,Plan,Plan started on,Plan ends on,Amount still due,Joined on\nRavi Kumar,9876543210,M,Monthly,01/12/2026,31/12/2026,0,15/03/2025\nPriya Sharma,9876501234,F,Quarterly,10/11/2026,09/02/2027,1500,10/11/2026\n';
const STEPS = ['Upload', 'Match columns', 'Check', 'Done'];

/** Bring an existing register/Excel into Gyment: upload → match columns → check → import. */
export default function ImportMembersPage() {
  const { message } = App.useApp();
  const perm = usePermissions();
  const role = perm.role;
  const isAdmin = perm.can('members.import');
  const plans = useApi(() => membershipPlansApi.planOptions(), []);
  const [step, setStep] = useState(0);
  const [file, setFile] = useState<string>('');
  const [sheet, setSheet] = useState<Sheet>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [map, setMap] = useState<Partial<Record<Field, number>>>({});
  const [planMap, setPlanMap] = useState<Record<string, string>>({});
  const [check, setCheck] = useState<ImportResponse | null>(null);
  const [done, setDone] = useState<ImportResponse | null>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const headers = useMemo(() => (sheet[0] ?? []).map((h, i) => (hasHeader ? h || `Column ${i + 1}` : `Column ${i + 1}`)), [sheet, hasHeader]);
  const body = useMemo(() => (hasHeader ? sheet.slice(1) : sheet), [sheet, hasHeader]);
  const width = Math.max(0, ...sheet.map((r) => r.length));

  const load = async (f?: File) => {
    if (!f) return;
    try {
      const s = await readSheet(f);
      if (s.length < 2) throw new Error('This file looks empty.');
      if (s.length > 501) throw new Error('Import up to 500 members at a time — split the file into parts.');
      setFile(f.name);
      setSheet(s);
      // guess columns from the first row
      const hs = s[0].map(norm);
      const m: Partial<Record<Field, number>> = {};
      for (const fd of FIELDS) {
        const i = hs.findIndex((h, idx) => !Object.values(m).includes(idx) && fd.guess.some((g) => h === g || h.includes(g)));
        if (i >= 0) m[fd.key] = i;
      }
      setMap(m);
      setHasHeader(true);
      setStep(1);
    } catch (e) {
      message.error((e as Error).message);
    }
  };

  // distinct plan names in the file → Gyment plan
  const planValues = useMemo(() => {
    if (map.plan == null) return [];
    return [...new Set(body.map((r) => (r[map.plan!] ?? '').trim()).filter(Boolean))].slice(0, 30);
  }, [body, map.plan]);
  const autoPlan = (v: string) => (plans.data ?? []).find((p) => norm(p.name) === norm(v) || norm(p.name).includes(norm(v)) || norm(v).includes(norm(p.name)))?.id ?? '';
  const planFor = (v: string) => (v in planMap ? planMap[v] : autoPlan(v));

  const rows = useMemo<ImportRow[]>(() => {
    const cell = (r: string[], f: Field) => (map[f] == null ? '' : (r[map[f]!] ?? '').trim());
    return body.map((r, i) => {
      const planText = cell(r, 'plan');
      return {
        row: i + (hasHeader ? 2 : 1),
        name: cell(r, 'name'),
        phone: cell(r, 'phone'),
        gender: cell(r, 'gender'),
        email: cell(r, 'email'),
        address: cell(r, 'address'),
        notes: cell(r, 'notes'),
        joinDate: toIsoDate(cell(r, 'joinDate')) ?? (cell(r, 'joinDate') ? 'bad' : ''),
        planId: planText ? planFor(planText) || null : null,
        startDate: toIsoDate(cell(r, 'startDate')) ?? (cell(r, 'startDate') ? 'bad' : ''),
        endDate: toIsoDate(cell(r, 'endDate')) ?? (cell(r, 'endDate') ? 'bad' : ''),
        due: cell(r, 'due'),
      };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body, map, planMap, plans.data, hasHeader]);

  const runCheck = async () => {
    setBusy(true);
    try {
      const r = await memberImportApi.run(rows, false);
      if (r.data) {
        setCheck(r.data);
        setStep(2);
      }
    } catch (e) {
      message.error((e as Error).message || 'Could not check the file');
    } finally {
      setBusy(false);
    }
  };
  const runImport = async () => {
    setBusy(true);
    try {
      const okRows = new Set(check?.results.filter((x) => x.ok).map((x) => x.row));
      const r = await memberImportApi.run(rows.filter((x) => okRows.has(x.row)), true);
      if (r.data) {
        setDone(r.data);
        setStep(3);
      }
    } catch (e) {
      message.error((e as Error).message || 'Import failed');
    } finally {
      setBusy(false);
    }
  };
  const downloadSample = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([SAMPLE], { type: 'text/csv' }));
    a.download = 'gyment-members-sample.csv';
    a.click();
  };
  const downloadErrors = () => {
    const bad = check?.results.filter((x) => !x.ok) ?? [];
    const csv = ['Row,Problem', ...bad.map((b) => `${b.row},"${(b.error ?? '').replace(/"/g, '""')}"`)].join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = 'rows-to-fix.csv';
    a.click();
  };

  if (role && !isAdmin) {
    return (
      <>
        <GymAdminTopbar title="Import members" />
        <main className="px-4 sm:px-6 lg:px-8"><div className="g-card p-6 text-[14px] text-gyment-muted">You don’t have permission to import members. Ask the gym owner.</div></main>
      </>
    );
  }

  const okCount = check?.results.filter((x) => x.ok).length ?? 0;
  const badCount = (check?.results.length ?? 0) - okCount;
  const canNext = map.name != null && map.phone != null;

  return (
    <>
      <GymAdminTopbar title="Import members" subtitle="Bring your existing register or Excel sheet into Gyment in a few minutes." actions={<Link href="/members" className="h-10 px-4 rounded-full g-glass border inline-flex items-center gap-2 text-[13.5px] font-semibold !text-gyment-text"><ArrowLeft className="w-4 h-4" /> Back to members</Link>} />
      <main className="w-full px-4 sm:px-6 lg:px-8 pt-2 pb-24 md:pb-12 space-y-5">
        {/* steps */}
        <ol className="m-0 p-2 mx-auto pb-6 list-none flex items-center gap-2 overflow-x-auto scrollbar-none">
          {STEPS.map((s, i) => (
            <li key={s} className="flex items-center gap-2 shrink-0">
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-[12.5px] font-semibold transition-colors ${i < step ? 'bg-[#1f8954] text-white' : i === step ? 'bg-[#2fae68]/15 text-[#1f8954] ring-2 ring-[#2fae68]/40' : 'bg-gyment-text/[0.06] text-gyment-muted'}`}>{i < step ? <Check className="w-4 h-4" /> : i + 1}</span>
              <span className={`text-[13px] ${i === step ? 'font-semibold text-gyment-text' : 'text-gyment-muted'}`}>{s}</span>
              {i < STEPS.length - 1 && <span className="w-8 sm:w-12 h-px bg-gyment-text/15" />}
            </li>
          ))}
        </ol>

        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.section key="up" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="g-card p-5 sm:p-8">
              <div
                onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
                onDragLeave={() => setDrag(false)}
                onDrop={(e) => { e.preventDefault(); setDrag(false); load(e.dataTransfer.files?.[0]); }}
                onClick={() => input.current?.click()}
                className={`rounded-2xl border-2 border-dashed px-6 py-14 sm:py-16 text-center cursor-pointer transition-colors ${drag ? 'border-[#2fae68] bg-[#2fae68]/[0.06]' : 'border-gyment-text/15 hover:border-[#2fae68]/60 hover:bg-[#2fae68]/[0.03]'}`}
              >
                <span className="mx-auto w-14 h-14 rounded-2xl bg-[#2fae68]/12 text-[#1f8954] flex items-center justify-center"><FileSpreadsheet className="w-7 h-7" /></span>
                <div className="mt-4 text-[17px] font-semibold text-gyment-text">Upload your Excel or CSV file</div>
                <div className="mt-1 text-[13.5px] text-gyment-muted">Drag it here or tap to choose · .xlsx or .csv · up to 500 members</div>
                <span className="mt-6 inline-flex h-11 px-6 rounded-full bg-primary text-white text-[14px] font-semibold items-center gap-2 shadow-[0_6px_16px_rgba(47,174,104,0.25)]"><Upload className="w-4 h-4" /> Choose file</span>
                <input ref={input} type="file" accept=".xlsx,.csv,.xls" className="hidden" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ''; }} />
              </div>
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 text-[13px]">
                {[
                  ['Any column order', 'You’ll match your columns to Gyment’s in the next step.'],
                  ['Only name & mobile needed', 'Plan, dates and dues are optional but recommended.'],
                  ['Nothing is saved yet', 'You’ll see every row checked before anything is added.'],
                ].map(([t, b]) => (
                  <div key={t} className="rounded-xl bg-gyment-text/[0.03] p-4"><div className="font-semibold text-gyment-text">{t}</div><div className="text-gyment-muted mt-1">{b}</div></div>
                ))}
              </div>
              <button type="button" onClick={downloadSample} className="mt-5 text-[13px] font-semibold text-[#1f8954] inline-flex items-center gap-1.5 cursor-pointer"><Download className="w-4 h-4" /> Download a sample file</button>
            </motion.section>
          )}

          {step === 1 && (
            <motion.section key="map" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
              <div className="g-card p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="m-0 text-[17px] font-semibold text-gyment-text">Which column has what?</h2>
                    <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">{file} · {body.length} rows. We guessed the matches — check them.</p>
                  </div>
                  <label className="inline-flex items-center gap-2 text-[13px] text-gyment-text cursor-pointer">
                    <input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} className="w-4 h-4 accent-[#1f8954]" /> First row has headings
                  </label>
                </div>
                <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-4">
                  {FIELDS.map((f) => {
                    const i = map[f.key];
                    const sample = i == null ? '' : body.slice(0, 3).map((r) => r[i]).filter(Boolean).join(', ');
                    return (
                      <div key={f.key}>
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-[13px] font-medium text-gyment-text">{f.label}{f.required && <span className="text-danger"> *</span>}</span>
                          <span className="text-[11.5px] text-gyment-muted">{f.hint}</span>
                        </div>
                        <Select
                          className="w-full mt-1"
                          size="large"
                          value={i ?? -1}
                          onChange={(v) => setMap((m) => ({ ...m, [f.key]: v === -1 ? undefined : v }))}
                          options={[{ value: -1, label: f.required ? '— choose a column —' : '— not in my file —' }, ...Array.from({ length: width }, (_, c) => ({ value: c, label: headers[c] ?? `Column ${c + 1}` }))]}
                          status={f.required && i == null ? 'error' : undefined}
                        />
                        {sample && <div className="mt-1 text-[11.5px] text-gyment-muted truncate">e.g. {sample}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {planValues.length > 0 && (
                <div className="g-card p-5 sm:p-6">
                  <h2 className="m-0 text-[17px] font-semibold text-gyment-text">Match your plans</h2>
                  <p className="m-0 mt-0.5 text-[13px] text-gyment-muted">Each plan name in your file → a plan in Gyment. Members on “No plan” are added without a plan.</p>
                  {(plans.data ?? []).length === 0 && <p className="mt-3 text-[13px] text-amber-700">You have no plans yet. <Link href="/memberships" className="font-semibold underline">Create your plans</Link> first so members get the right expiry.</p>}
                  <div className="mt-4 space-y-2.5">
                    {planValues.map((v) => (
                      <div key={v} className="flex flex-wrap items-center gap-3">
                        <span className="min-w-[140px] text-[14px] font-medium text-gyment-text">“{v}”</span>
                        <span className="text-gyment-muted">→</span>
                        <Select className="flex-1 min-w-[200px]" value={planFor(v)} onChange={(x) => setPlanMap((m) => ({ ...m, [v]: x }))} options={[{ value: '', label: 'No plan' }, ...(plans.data ?? []).map((p) => ({ value: p.id, label: `${p.name} · ${fmtMoney(p.price)}` }))]} />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap justify-between gap-2">
                <button type="button" onClick={() => setStep(0)} className="h-11 px-5 rounded-xl border border-gyment-text/10 text-[14px] font-semibold text-gyment-text cursor-pointer">Choose another file</button>
                <button type="button" disabled={!canNext || busy} onClick={runCheck} className="h-11 px-6 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50">
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />} Check {body.length} rows
                </button>
              </div>
            </motion.section>
          )}

          {step === 2 && check && (
            <motion.section key="check" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="g-card p-5"><div className="text-[13px] text-gyment-muted">Ready to add</div><div className="mt-1 text-[28px] font-bold text-[#1f8954] tabular-nums">{okCount}</div></div>
                <div className="g-card p-5"><div className="text-[13px] text-gyment-muted">Need fixing (will be skipped)</div><div className={`mt-1 text-[28px] font-bold tabular-nums ${badCount ? 'text-amber-600' : 'text-gyment-text'}`}>{badCount}</div></div>
              </div>
              {check.roomLeft !== null && <p className="m-0 text-[13px] text-gyment-muted">Your GYMENT plan has room for {check.roomLeft + okCount} more active members.</p>}

              <div className="g-card p-0 overflow-hidden">
                <div className="px-5 py-3 flex items-center justify-between gap-3 border-b border-gyment-text/[0.06]">
                  <span className="text-[14px] font-semibold text-gyment-text">Every row</span>
                  {badCount > 0 && <button type="button" onClick={downloadErrors} className="text-[12.5px] font-semibold text-[#1f8954] inline-flex items-center gap-1 cursor-pointer"><Download className="w-3.5 h-3.5" /> Download rows to fix</button>}
                </div>
                <ul className="m-0 p-0 list-none max-h-[420px] overflow-y-auto divide-y divide-gyment-text/[0.06]">
                  {check.results.map((x) => {
                    const r = rows.find((y) => y.row === x.row);
                    return (
                      <li key={x.row} className="px-5 py-2.5 flex items-center gap-3 text-[13px]">
                        <span className="w-10 text-gyment-muted tabular-nums">#{x.row}</span>
                        {x.ok ? <CheckCircle2 className="w-4 h-4 text-[#1f8954] shrink-0" /> : <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />}
                        <span className="min-w-0 flex-1 truncate text-gyment-text">{r?.name || '—'} <span className="text-gyment-muted">· {r?.phone || 'no mobile'}</span></span>
                        <span className={`text-right truncate max-w-[45%] ${x.ok ? 'text-gyment-muted' : 'text-amber-700 dark:text-amber-300'}`}>
                          {x.ok ? `${(plans.data ?? []).find((p) => p.id === r?.planId)?.name ?? 'No plan'}${Number(r?.due) > 0 ? ` · ${fmtMoney(Number(r?.due))} due` : ''}` : x.error}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="flex flex-wrap justify-between gap-2">
                <button type="button" onClick={() => setStep(1)} className="h-11 px-5 rounded-xl border border-gyment-text/10 text-[14px] font-semibold text-gyment-text cursor-pointer">Back</button>
                <button type="button" disabled={!okCount || busy} onClick={runImport} className="h-11 px-6 rounded-xl bg-[#1f8954] hover:bg-[#1a7547] text-white text-[14px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50">
                  {busy && <Loader2 className="w-4 h-4 animate-spin" />} Add {okCount} member{okCount === 1 ? '' : 's'}
                </button>
              </div>
            </motion.section>
          )}

          {step === 3 && done && (
            <motion.section key="done" initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }} className="g-card p-8 text-center">
              <motion.span initial={{ scale: 0.4 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 16 }} className="mx-auto w-16 h-16 rounded-full bg-[#2fae68]/15 text-[#1f8954] flex items-center justify-center"><Check className="w-8 h-8 stroke-[3]" /></motion.span>
              <h2 className="m-0 mt-4 text-[22px] font-semibold text-gyment-text">{done.created} member{done.created === 1 ? '' : 's'} added</h2>
              <p className="m-0 mt-1 text-[14px] text-gyment-muted">{done.failed ? `${done.failed} row${done.failed === 1 ? '' : 's'} couldn’t be saved.` : 'Everyone is in. Their plans, expiry dates and dues are set.'}</p>
              {done.failed > 0 && (
                <ul className="mt-3 mx-auto max-w-[420px] text-left text-[12.5px] text-amber-700 list-none p-0">
                  {done.results.filter((r) => !r.ok).slice(0, 5).map((r) => <li key={r.row}><X className="inline w-3 h-3" /> Row {r.row}: {r.error}</li>)}
                </ul>
              )}
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                <Link href="/members" className="h-11 px-6 rounded-xl bg-[#1f8954] !text-white text-[14px] font-semibold inline-flex items-center">See members</Link>
                <button type="button" onClick={() => { setStep(0); setSheet([]); setCheck(null); setDone(null); setPlanMap({}); }} className="h-11 px-5 rounded-xl border border-gyment-text/10 text-[14px] font-semibold text-gyment-text cursor-pointer">Import another file</button>
              </div>
            </motion.section>
          )}
        </AnimatePresence>
      </main>
    </>
  );
}
