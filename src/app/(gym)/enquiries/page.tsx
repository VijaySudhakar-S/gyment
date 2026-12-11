'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { App, Dropdown } from 'antd';
import { motion } from 'framer-motion';
import { CalendarClock, Check, Pencil, Phone, PhoneCall, Plus, RotateCcw, Search, Trash2, UserCheck, UserPlus, X } from 'lucide-react';
import { GymAdminTopbar } from '@/components/gym-admin/layout/GymAdminTopbar';
import { EmptyState, ListPagination, PillButton } from '@/components/gym-admin/shared/list/ListKit';
import { RowsSkeleton } from '@/components/gym-admin/shared/Skeletons';
import { EnquiryModal } from '@/components/gym-admin/enquiries/EnquiryModal';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { useGymAdmin } from '@/context/GymAdminContext';
import { useApi } from '@/hooks/useApi';
import { enquiriesApi } from '@/lib/api/gymadmin/enquiries.api';
import { gymSettingsApi } from '@/lib/api/gymadmin/gymSettings.api';
import { membershipPlansApi } from '@/lib/api/gymadmin/membershipPlans.api';
import { fmtDate, timeAgo } from '@/lib/formatters';
import { enquiryFollowUp, waLink } from '@/lib/share/memberMessages';
import type { EnquiryRow, EnquiryTab } from '@/types/enquiries';

const TABS: { value: EnquiryTab; label: string }[] = [
  { value: 'today', label: 'To call today' },
  { value: 'open', label: 'All open' },
  { value: 'joined', label: 'Joined' },
  { value: 'lost', label: 'Not interested' },
];
const todayStr = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
const plusDays = (n: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(Date.now() + n * 86_400_000));
const t12 = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Enquiries: people who visited or called but haven't joined — call them back and turn them into members. */
/** Follow-up chip colours (late / today / later). */
const DUE_TONE = {
  late: 'bg-red-50 text-red-600 dark:bg-red-500/10',
  today: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10',
  later: 'bg-sky-50 text-sky-700 dark:bg-sky-500/10',
} as const;

export default function EnquiriesPage() {
  const { message, modal } = App.useApp();
  const router = useRouter();
  const { gymName } = useGymAdmin();
  const [tab, setTab] = useState<EnquiryTab>('today');
  const [q, setQ] = useState('');
  const [search, setSearch] = useState('');
  const [pg, setPg] = useState({ page: 1, pageSize: 10 });
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(q);
      setPg((x) => ({ ...x, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const api = useApi(() => enquiriesApi.list(tab, search, pg.page, pg.pageSize), [tab, search, pg]);
  const plans = useApi(() => membershipPlansApi.planOptions(), []);
  const profile = useApi(() => gymSettingsApi.profile(), []);
  const [edit, setEdit] = useState<{ open: boolean; row: EnquiryRow | null }>({ open: false, row: null });
  const d = api.data;

  const cheapest = (plans.data ?? []).reduce<{ name: string; price: number } | null>((a, p) => (!a || p.price < a.price ? { name: p.name, price: p.price } : a), null);
  const hours = profile.data ? `${t12(profile.data.openTime)} – ${t12(profile.data.closeTime)}` : null;

  const act = async (r: EnquiryRow, a: Parameters<typeof enquiriesApi.act>[1], ok: string) => {
    try {
      await enquiriesApi.act(r.id, a);
      message.success(ok);
      api.reload();
    } catch (e) {
      message.error((e as Error).message || 'Could not save');
    }
  };
  const join = (r: EnquiryRow) => router.push(`/members?add=1&enquiry=${r.id}&name=${encodeURIComponent(r.name)}&phone=${encodeURIComponent(r.phone)}${r.note ? `&note=${encodeURIComponent(r.note)}` : ''}`);
  const remove = (r: EnquiryRow) =>
    modal.confirm({ title: `Delete ${r.name}’s enquiry?`, okText: 'Delete', okButtonProps: { danger: true }, centered: true, onOk: async () => { await enquiriesApi.remove(r.id); message.success('Enquiry deleted'); api.reload(); } });

  const followChip = (r: EnquiryRow) => {
    if (r.status === 'JOINED') return <span className="h-6 px-2 rounded-full bg-[#2fae68]/12 text-[#1f8954] text-[11.5px] font-semibold inline-flex items-center gap-1"><UserCheck className="w-3 h-3" /> Joined</span>;
    if (r.status === 'LOST') return <span className="h-6 px-2 rounded-full bg-gyment-text/6 text-gyment-muted text-[11.5px] font-semibold inline-flex items-center">Not interested</span>;
    if (!r.followUpDate) return <span className="h-6 px-2 rounded-full bg-gyment-text/6 text-gyment-muted text-[11.5px] inline-flex items-center">No follow-up set</span>;
    const t = todayStr();
    const late = r.followUpDate < t;
    const today = r.followUpDate === t;
    return (
      <span className={`h-6 px-2 rounded-full text-[11.5px] font-semibold inline-flex items-center gap-1 ${DUE_TONE[late ? 'late' : today ? 'today' : 'later']}`}>
        <CalendarClock className="w-3 h-3" /> {late ? `Was due ${fmtDate(r.followUpDate, false)}` : today ? 'Call today' : `Call ${fmtDate(r.followUpDate, false)}`}
      </span>
    );
  };

  return (
    <>
      <GymAdminTopbar
        title="Enquiries"
        subtitle="People who visited or called but haven’t joined yet. Follow up and turn them into members."
        actions={<PillButton icon={Plus} onClick={() => setEdit({ open: true, row: null })}>New enquiry</PillButton>}
        fab={[{ icon: Plus, label: 'New enquiry', onClick: () => setEdit({ open: true, row: null }) }]}
      />
      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full px-4 sm:px-6 lg:px-8 pt-1 pb-24 md:pb-12 space-y-4">
        <motion.div variants={dashItem} className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto scrollbar-none"><div className="inline-flex gap-1 p-1 rounded-full g-glass border">
            {TABS.map((t) => {
              const on = tab === t.value;
              const n = d?.counts[t.value];
              return (
                <button key={t.value} type="button" onClick={() => { setTab(t.value); setPg((x) => ({ ...x, page: 1 })); }} className={`relative shrink-0 h-9 px-3.5 rounded-full text-[13px] font-semibold cursor-pointer whitespace-nowrap ${on ? 'text-white' : 'text-gyment-muted hover:text-gyment-text'}`}>
                  {on && <motion.span layoutId="enq-tab" transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-full bg-[#1f8954]" />}
                  <span className="relative">{t.label}{n != null ? ` ${n}` : ''}</span>
                </button>
              );
            })}
          </div></div>
          <div className="relative sm:ml-auto sm:w-70">
            <Search className="absolute z-10 pointer-events-none left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gyment-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or mobile" className="w-full h-10 pl-10 pr-3 rounded-full g-glass border text-[14px] text-gyment-text outline-none focus:border-primary" />
          </div>
        </motion.div>

        <motion.section variants={dashItem} className="g-card p-0 overflow-hidden">
          {!d ? (
            <RowsSkeleton rows={5} />
          ) : d.items.length ? (
            <ul className="g-stagger m-0 p-0 list-none divide-y divide-gyment-text/6">
              {d.items.map((r) => {
                const open = r.status === 'NEW' || r.status === 'FOLLOW_UP';
                return (
                  <li key={r.id} className="px-4 sm:px-5 py-4 sm:py-3.5 flex flex-col sm:flex-row sm:items-center gap-x-3 gap-y-3">
                    <div className="min-w-0 sm:flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <button type="button" onClick={() => setEdit({ open: true, row: r })} className="text-[14.5px] font-semibold text-gyment-text hover:underline cursor-pointer">{r.name}</button>
                        {followChip(r)}
                      </div>
                      <div className="mt-0.5 text-[12.5px] text-gyment-muted sm:truncate leading-snug">
                        {r.phone}
                        {r.interest ? ` · ${r.interest}` : ''}
                        {r.source ? ` · ${r.source}` : ''}
                        {r.lastContactAt ? ` · last talked ${timeAgo(r.lastContactAt)}` : ` · added ${timeAgo(r.createdAt)}`}
                      </div>
                      {r.note && <div className="mt-0.5 text-[12.5px] text-gyment-text/80 truncate">“{r.note}”</div>}
                      {r.existingMemberId && open && (
                        <button type="button" onClick={() => router.push(`/members/${r.existingMemberId}`)} className="mt-1 text-[12px] font-semibold text-[#1f8954] cursor-pointer">Already a member — open profile</button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 sm:gap-1.5 sm:justify-end [&>a]:max-sm:w-11 [&>a]:max-sm:h-11">
                      {open ? (
                        <>
                          <a href={`tel:${r.phone}`} onClick={() => act(r, { action: 'contacted', next: plusDays(3) }, 'Marked as called · follow up in 3 days')} aria-label={`Call ${r.name}`} className="w-9 h-9 rounded-full border border-gyment-text/10 flex items-center justify-center text-gyment-text hover:bg-gyment-text/4">
                            <Phone className="w-4 h-4" />
                          </a>
                          <a
                            href={waLink(r.phone, enquiryFollowUp(gymName || 'our gym', r.name, { cheapest, hours, interest: r.interest }))}
                            target="_blank"
                            rel="noreferrer"
                            onClick={() => act(r, { action: 'contacted', next: plusDays(3) }, 'Message sent · follow up in 3 days')}
                            aria-label={`WhatsApp ${r.name}`}
                            className="w-9 h-9 rounded-full border border-gyment-text/10 flex items-center justify-center hover:bg-[#25D366]/10"
                          >
                            <WhatsAppIcon className="w-4 h-4" />
                          </a>
                          <button type="button" onClick={() => join(r)} className="max-sm:flex-1 max-sm:h-11 justify-center h-9 px-4 rounded-full bg-[#1f8954] hover:bg-[#1a7547] text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-95 transition-transform">
                            <UserPlus className="w-4 h-4" /> Join
                          </button>
                        </>
                      ) : r.status === 'JOINED' && r.memberId ? (
                        <button type="button" onClick={() => router.push(`/members/${r.memberId}`)} className="h-9 px-4 rounded-full border border-gyment-text/10 text-[13px] font-semibold text-gyment-text cursor-pointer">Open member</button>
                      ) : null}
                      <Dropdown
                        trigger={['click']}
                        placement="bottomRight"
                        menu={{
                          items: [
                            ...(open
                              ? [
                                  { key: 'tom', icon: <CalendarClock className="w-4 h-4" />, label: 'Call again tomorrow', onClick: () => act(r, { action: 'contacted', next: plusDays(1) }, 'Follow-up set for tomorrow') },
                                  { key: 'week', icon: <CalendarClock className="w-4 h-4" />, label: 'Call again next week', onClick: () => act(r, { action: 'contacted', next: plusDays(7) }, 'Follow-up set for next week') },
                                  { key: 'done', icon: <Check className="w-4 h-4" />, label: 'Talked — no follow-up', onClick: () => act(r, { action: 'contacted', next: null }, 'Saved') },
                                  { key: 'lost', icon: <X className="w-4 h-4" />, label: 'Not interested', onClick: () => act(r, { action: 'lost' }, 'Moved to Not interested') },
                                ]
                              : [{ key: 'reopen', icon: <RotateCcw className="w-4 h-4" />, label: 'Follow up again', onClick: () => act(r, { action: 'reopen' }, 'Back in your list') }]),
                            { key: 'edit', icon: <Pencil className="w-4 h-4" />, label: 'Edit', onClick: () => setEdit({ open: true, row: r }) },
                            { type: 'divider' as const },
                            { key: 'del', danger: true, icon: <Trash2 className="w-4 h-4" />, label: 'Delete', onClick: () => remove(r) },
                          ],
                        }}
                      >
                        <button type="button" aria-label="More" className="w-9 h-9 rounded-full flex items-center justify-center text-gyment-muted hover:bg-gyment-text/5 cursor-pointer">⋯</button>
                      </Dropdown>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyState
              icon={PhoneCall}
              title={tab === 'today' ? 'Nobody to call today' : tab === 'joined' ? 'No one has joined from enquiries yet' : tab === 'lost' ? 'Nobody here' : 'No open enquiries'}
              body={tab === 'today' ? 'When someone visits or calls, add them here so you remember to follow up.' : 'Add walk-ins and calls with “New enquiry”.'}
              action={tab === 'today' || tab === 'open' ? <PillButton icon={Plus} onClick={() => setEdit({ open: true, row: null })}>New enquiry</PillButton> : undefined}
            />
          )}
        </motion.section>
        {d && d.total > 0 && <ListPagination page={d.page} pageSize={d.pageSize} total={d.total} noun="enquiries" onChange={(page, pageSize) => setPg({ page, pageSize })} />}
      </motion.main>

      <EnquiryModal open={edit.open} editing={edit.row} onClose={() => setEdit({ open: false, row: null })} onSaved={() => { if (!edit.row) { setPg((x) => ({ ...x, page: 1 })); if (tab !== 'open') setTab('open'); else api.reload(); } else api.reload(); }} />
    </>
  );
}
