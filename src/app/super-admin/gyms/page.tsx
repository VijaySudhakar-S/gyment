'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { App, Dropdown, Select, Table } from 'antd';
import type { MenuProps, TableColumnsType } from 'antd';
import { ArrowUpRight, Ban, Download, Dumbbell, Eye, IndianRupee, MapPin, MoreHorizontal, Plus, Power, RefreshCw, Repeat, Search, Trash2, X } from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { AddGymModal } from '@/components/super-admin/gyms/AddGymModal';
import { RenewGymSubscriptionModal } from '@/components/super-admin/gyms/RenewGymSubscriptionModal';
import { RecordPaymentModal, type PayableInvoice } from '@/components/super-admin/billing/RecordPaymentModal';
import { PaymentFlag, fmtDate, fmtMoney } from '@/components/super-admin/billing/BillingKit';
import { DeleteGymModal, ToggleGymModal } from '@/components/super-admin/gyms/GymActionModals';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { TableSkeleton } from '@/components/shared/skeletons';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { useDebounce } from '@/hooks/useDebounce';
import { gymsApi, GymData, GymStatusCounts } from '@/lib/api/superadmin/gyms.api';
import { subscriptionsApi } from '@/lib/api/superadmin/subscriptions.api';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { reportsApi } from '@/lib/api/superadmin/reports.api';
import { Avatar, PlanLine } from '@/components/super-admin/gyms/GymListParts';

const TABS: { value: keyof GymStatusCounts; label: string }[] = [
  { value: 'ALL', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'TRIAL', label: 'Trial' },
  { value: 'GRACE', label: 'Grace' },
  { value: 'SUSPENDED', label: 'Suspended' },
];

const glassBtn =
  'g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center justify-center gap-2 cursor-pointer transition-colors hover:border-primary/40 disabled:opacity-60';
const iconBtn =
  'g-glass w-8 h-8 rounded-full border flex items-center justify-center text-gyment-muted hover:text-primary-dark hover:border-primary/40 cursor-pointer transition-colors';
const selectCls = 'auth-pill-select w-full sm:w-[140px]';

export default function GymsPage() {
  const router = useRouter();
  const { message } = App.useApp();

  const [gyms, setGyms] = useState<GymData[]>([]);
  const [counts, setCounts] = useState<GymStatusCounts | null>(null);
  const [plans, setPlans] = useState<PlanData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [tab, setTab] = useState<keyof GymStatusCounts>('ALL');
  const [planFilter, setPlanFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [addOpen, setAddOpen] = useState(false);
  const [renewMode, setRenewMode] = useState<'RENEW' | 'UPGRADE'>('RENEW');
  const [renewing, setRenewing] = useState<GymData | null>(null);
  const [paying, setPaying] = useState<PayableInvoice | null>(null);
  const [toggling, setToggling] = useState<GymData | null>(null);
  const [deleting, setDeleting] = useState<GymData | null>(null);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await gymsApi.getAll({
        search: debouncedSearch.trim() || undefined,
        status: tab === 'ALL' ? undefined : tab,
        planId: planFilter || undefined,
        payment: paymentFilter || undefined,
      });
      if (res.status && Array.isArray(res.data)) {
        setGyms(res.data);
        if (res.counts) setCounts(res.counts);
      }
    } catch (error: any) {
      message.error(error.message || 'Failed to load gyms');
    } finally {
      setIsLoading(false);
      setHasLoaded(true);
    }
  }, [debouncedSearch, tab, planFilter, paymentFilter, message]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    plansApi
      .getAll()
      .then((r) => r.status && Array.isArray(r.data) && setPlans(r.data))
      .catch(() => undefined);
  }, []);

  const filterKey = `${debouncedSearch}|${tab}|${planFilter}|${paymentFilter}`;
  const [lastKey, setLastKey] = useState(filterKey);
  if (lastKey !== filterKey) {
    setLastKey(filterKey);
    setPage(1);
  }

  const hasFilters = !!(search || tab !== 'ALL' || planFilter || paymentFilter);
  const clearFilters = () => {
    setSearch('');
    setTab('ALL');
    setPlanFilter('');
    setPaymentFilter('');
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const res = await reportsApi.exportData('gyms');
      if (res.status && res.data) {
        const blob = new Blob([res.data.content], { type: res.data.mimeType });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = res.data.filename;
        a.click();
        URL.revokeObjectURL(url);
      }
    } catch {
      message.error('Failed to export gyms');
    } finally {
      setExporting(false);
    }
  };

  /** Load the invoice behind a gym's outstanding balance and open Record payment. */
  const openPay = async (g: GymData) => {
    const subId = g.billing?.subscriptionId;
    if (!subId) return;
    try {
      // The oldest unpaid invoice may not be the current period — gym billing knows
      const r = await subscriptionsApi.getGymBilling(g.id);
      const inv = r.data?.invoices
        .filter((i) => i.amountDue > 0 && i.status !== 'CANCELLED')
        .sort((a, b) => (a.dueDate ?? a.startDate).localeCompare(b.dueDate ?? b.startDate))[0];
      if (!inv) {
        message.info('Nothing is due for this gym.');
        return load();
      }
      setPaying({ ...inv, gymName: g.name });
    } catch (e: any) {
      message.error(e?.message || 'Could not load the invoice');
    }
  };

  const menuFor = (g: GymData): MenuProps['items'] => {
    const suspended = g.status === 'SUSPENDED' || g.status === 'INACTIVE';
    return [
      { key: 'open', icon: <Eye className="w-4 h-4" />, label: 'Open gym', onClick: () => router.push(`/super-admin/gyms/${g.id}`) },
      { type: 'divider' as const },
      { key: 'renew', icon: <RefreshCw className="w-4 h-4" />, label: g.activeSubscription?.status === 'TRIAL' ? 'Convert trial to paid' : 'Renew', onClick: () => { setRenewMode('RENEW'); setRenewing(g); } },
      ...(g.activeSubscription?.status === 'ACTIVE'
        ? [{ key: 'upgrade', icon: <Repeat className="w-4 h-4" />, label: 'Upgrade plan', onClick: () => { setRenewMode('UPGRADE'); setRenewing(g); } }]
        : []),
      { type: 'divider' as const },
      {
        key: 'toggle',
        icon: suspended ? <Power className="w-4 h-4" /> : <Ban className="w-4 h-4" />,
        danger: !suspended,
        label: suspended ? 'Activate' : 'Suspend',
        onClick: () => setToggling(g),
      },
      {
        key: 'delete',
        danger: true,
        icon: <Trash2 className="w-4 h-4" />,
        label: 'Delete gym',
        onClick: () => setDeleting(g),
      },
    ];
  };

  const columns: TableColumnsType<GymData> = [
    {
      title: 'Gym',
      key: 'gym',
      render: (_, g) => (
        <button type="button" onClick={() => router.push(`/super-admin/gyms/${g.id}`)} className="flex items-center gap-3 text-left cursor-pointer group min-w-0">
          <Avatar name={g.name} />
          <span className="min-w-0">
            <span className="flex items-center gap-1 font-semibold text-gyment-text group-hover:text-primary-dark truncate max-w-[220px]">
              {g.name}
              {g.selfSignup && <span className="shrink-0 ml-1 px-1.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[10.5px] font-semibold">Self signup</span>}
              <ArrowUpRight className="w-3.5 h-3.5 opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all" />
            </span>
            <span className="block text-[12px] text-gyment-muted truncate">
              {g.code}
              {g.city || g.location ? ` · ${[g.location, g.city].filter(Boolean).join(', ')}` : ''}
            </span>
          </span>
        </button>
      ),
    },
    {
      title: 'Owner',
      key: 'owner',
      render: (_, g) => (
        <div className="min-w-0">
          <div className="text-gyment-text truncate max-w-[180px]">{g.ownerName || g.primaryAdmin?.name || '—'}</div>
          <div className="text-[12px] text-gyment-muted truncate max-w-[180px]">{g.contactPhone || g.contactEmail || ''}</div>
        </div>
      ),
    },
    {
      title: 'Plan',
      key: 'plan',
      render: (_, g) => (
        <div>
          <div className="font-medium text-gyment-text">{g.activeSubscription?.planName || '—'}</div>
          <PlanLine g={g} />
        </div>
      ),
    },
    {
      title: 'Billing',
      key: 'billing',
      render: (_, g) =>
        g.billing?.flag ? (
          <div className="flex flex-col items-start gap-1">
            <PaymentFlag flag={g.billing.flag} />
            {g.billing.amountDue > 0 && <span className="text-[12px] text-gyment-muted tabular-nums">{fmtMoney(g.billing.amountDue)} due</span>}
          </div>
        ) : (
          <span className="text-gyment-muted">—</span>
        ),
    },
    {
      title: 'Status',
      key: 'status',
      render: (_, g) => <StatusBadge status={g.status} />,
    },
    {
      title: 'Joined',
      key: 'joined',
      render: (_, g) => <span className="text-[13px] text-gyment-muted whitespace-nowrap">{fmtDate(g.createdAt)}</span>,
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, g) => (
        <div className="flex items-center justify-end gap-1.5">
          {(g.billing?.amountDue ?? 0) > 0 ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => openPay(g)}
              className="h-8 px-3 rounded-full bg-primary hover:bg-primary-dark text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <IndianRupee className="w-3.5 h-3.5" /> Record
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => router.push(`/super-admin/gyms/${g.id}`)}
              className="g-glass h-8 px-3 rounded-full border text-[12.5px] font-semibold text-gyment-text inline-flex items-center gap-1.5 cursor-pointer hover:border-primary/40 transition-colors"
            >
              <Eye className="w-3.5 h-3.5" /> View
            </motion.button>
          )}
          <Dropdown menu={{ items: menuFor(g) }} trigger={['click']} placement="bottomRight">
            <button type="button" aria-label="More actions" className={iconBtn}>
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </Dropdown>
        </div>
      ),
    },
  ];

  const paged = useMemo(() => gyms.slice((page - 1) * pageSize, page * pageSize), [gyms, page, pageSize]);
  const showSkeleton = isLoading && !hasLoaded;

  const emptyState = (
    <div className="flex flex-col items-center py-10">
      <Dumbbell className="w-9 h-9 mb-3 text-gyment-muted/50" />
      <div className="font-semibold text-[14px] text-gyment-text">{hasFilters ? 'No gyms match' : 'No gyms yet'}</div>
      <div className="text-[12.5px] text-gyment-muted mt-0.5">{hasFilters ? 'Try clearing the filters.' : 'Add your first gym to get started.'}</div>
      {hasFilters ? (
        <button type="button" onClick={clearFilters} className="mt-4 h-9 px-4 rounded-full bg-primary-light text-primary-dark text-[13px] font-semibold cursor-pointer">Clear filters</button>
      ) : (
        <button type="button" onClick={() => setAddOpen(true)} className="mt-4 h-9 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
          <Plus className="w-4 h-4" /> Add gym
        </button>
      )}
    </div>
  );

  return (
    <>
      <Topbar
        title="Gyms"
        subtitle="Every gym on GYMENT, its plan and what it owes."
        actions={
          <>
            <button type="button" onClick={handleExport} disabled={exporting} className={`${glassBtn} !px-3 sm:!px-4`}>
              <Download className={`w-4 h-4 ${exporting ? 'animate-bounce' : ''}`} />
              <span className="hidden sm:inline">Export</span>
            </button>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="group h-10 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors active:scale-[0.98]"
            >
              <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
              Add Gym
            </button>
          </>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8 space-y-4">
        {/* Toolbar */}
        <motion.section variants={dashItem} className="flex flex-col xl:flex-row xl:items-center gap-2.5">
          <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] shrink-0">
            <div className="g-glass inline-flex p-1 rounded-full border">
              {TABS.map((t) => {
                const active = tab === t.value;
                return (
                  <motion.button
                    key={t.value}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setTab(t.value)}
                    className={`relative h-8 px-3.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${active ? 'text-white' : 'text-gyment-muted hover:text-gyment-text'}`}
                  >
                    {active && <motion.span layoutId="gyms-tab" transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-full bg-primary" />}
                    <span className="relative inline-flex items-center gap-1.5">
                      {t.label}
                      <span className={`text-[11px] tabular-nums ${active ? 'text-white/85' : t.value === 'GRACE' && (counts?.GRACE ?? 0) > 0 ? 'text-danger' : 'text-gyment-muted/70'}`}>
                        {counts?.[t.value] ?? 0}
                      </span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 xl:flex-1 xl:min-w-0">
            <label className="group relative w-full sm:w-[240px] xl:w-auto xl:flex-1 xl:max-w-[300px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gyment-muted group-focus-within:text-primary transition-colors" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search gym, owner, phone or city"
                className="g-glass w-full h-9 pl-9 pr-8 rounded-full border text-[16px] sm:text-[13px] text-gyment-text placeholder:text-gyment-muted outline-none transition-[border-color,box-shadow] focus:!border-primary focus:shadow-[0_0_0_3px_rgba(47,174,104,0.14)]"
              />
              <AnimatePresence>
                {search && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.6 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.6 }}
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Clear search"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-gyment-bg dark:bg-white/10 flex items-center justify-center text-gyment-muted cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </motion.button>
                )}
              </AnimatePresence>
            </label>

            <div className="grid grid-cols-2 sm:flex gap-2">
              <Select
                allowClear
                placeholder="Plan"
                value={planFilter || undefined}
                onChange={(v) => setPlanFilter(v || '')}
                className={selectCls}
                options={plans.map((p) => ({ value: p.id, label: p.name }))}
              />
              <Select
                allowClear
                placeholder="Payment"
                value={paymentFilter || undefined}
                onChange={(v) => setPaymentFilter(v || '')}
                className={selectCls}
                options={[
                  { value: 'OVERDUE', label: 'Overdue' },
                  { value: 'UNPAID', label: 'Has balance' },
                  { value: 'PAID', label: 'All paid' },
                ]}
              />
            </div>

            <div className="sm:ml-auto flex items-center justify-between sm:justify-end gap-3 px-1 shrink-0">
              <span className="text-[12.5px] text-gyment-muted tabular-nums">
                {gyms.length} {gyms.length === 1 ? 'gym' : 'gyms'}
              </span>
              <AnimatePresence>
                {hasFilters && (
                  <motion.button
                    initial={{ opacity: 0, x: 8 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 8 }}
                    type="button"
                    onClick={clearFilters}
                    className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-primary-light text-[12px] font-semibold text-primary-dark cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Clear
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.section>

        {/* Desktop table */}
        <motion.section variants={dashItem} className="hidden lg:block g-card overflow-hidden">
          {showSkeleton ? (
            <TableSkeleton rows={6} columns={7} />
          ) : (
            <Table<GymData>
              className="users-table"
              columns={columns}
              dataSource={gyms}
              rowKey="id"
              loading={isLoading}
              pagination={{
                current: page,
                pageSize,
                onChange: (p, s) => {
                  setPage(p);
                  setPageSize(s);
                },
                showSizeChanger: true,
                showTotal: (t, r) => `${r[0]}–${r[1]} of ${t}`,
                className: '!px-5',
              }}
              locale={{ emptyText: emptyState }}
            />
          )}
        </motion.section>

        {/* Mobile cards */}
        <motion.section variants={dashItem} className="lg:hidden space-y-3">
          {showSkeleton ? (
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="g-card h-[168px] animate-pulse" />)
          ) : gyms.length === 0 ? (
            <div className="g-card">{emptyState}</div>
          ) : (
            <>
              <AnimatePresence initial={false}>
                {paged.map((g, i) => (
                  <motion.article
                    key={g.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="g-card p-4 flex flex-col gap-3"
                  >
                    <button type="button" onClick={() => router.push(`/super-admin/gyms/${g.id}`)} className="flex items-start gap-3 text-left cursor-pointer">
                      <Avatar name={g.name} />
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center font-semibold text-[14.5px] text-gyment-text truncate">{g.name}{g.selfSignup && <span className="shrink-0 ml-1 px-1.5 py-0.5 rounded-full bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[10.5px] font-semibold">Self signup</span>}</span>
                        <span className="block text-[12px] text-gyment-muted truncate">
                          {g.ownerName || g.primaryAdmin?.name || '—'} · {g.code}
                        </span>
                      </span>
                      <StatusBadge status={g.status} />
                    </button>
                    <div className="flex items-center justify-between gap-3 text-[13px]">
                      <span className="min-w-0">
                        <span className="block font-medium text-gyment-text">{g.activeSubscription?.planName || 'No plan'}</span>
                        <PlanLine g={g} />
                      </span>
                      {g.billing?.flag && <PaymentFlag flag={g.billing.flag} />}
                    </div>
                    {(g.location || g.city) && (
                      <div className="flex items-center gap-1.5 text-[12px] text-gyment-muted">
                        <MapPin className="w-3.5 h-3.5" /> {[g.location, g.city].filter(Boolean).join(', ')}
                      </div>
                    )}
                    <div className="flex items-center gap-2">
                      {(g.billing?.amountDue ?? 0) > 0 ? (
                        <button type="button" onClick={() => openPay(g)} className="flex-1 h-9 rounded-full bg-primary text-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]">
                          <IndianRupee className="w-3.5 h-3.5" /> Record {fmtMoney(g.billing!.amountDue)}
                        </button>
                      ) : (
                        <button type="button" onClick={() => router.push(`/super-admin/gyms/${g.id}`)} className="flex-1 g-glass h-9 rounded-full border text-[12.5px] font-semibold text-gyment-text inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]">
                          <Eye className="w-3.5 h-3.5" /> View gym
                        </button>
                      )}
                      <Dropdown menu={{ items: menuFor(g) }} trigger={['click']} placement="bottomRight">
                        <button type="button" aria-label="More actions" className={`${iconBtn} !w-9 !h-9`}>
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </Dropdown>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
              {gyms.length > pageSize && (
                <div className="flex items-center justify-between pt-1">
                  <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className={`${glassBtn} !h-9 disabled:opacity-40`}>Previous</button>
                  <span className="text-[12.5px] text-gyment-muted tabular-nums">
                    {page} / {Math.ceil(gyms.length / pageSize)}
                  </span>
                  <button type="button" disabled={page * pageSize >= gyms.length} onClick={() => setPage(page + 1)} className={`${glassBtn} !h-9 disabled:opacity-40`}>Next</button>
                </div>
              )}
            </>
          )}
        </motion.section>
      </motion.main>

      {/* ---------------- Modals ---------------- */}
      <AddGymModal open={addOpen} onClose={() => setAddOpen(false)} onSuccess={load} />

      <RenewGymSubscriptionModal
        open={!!renewing}
        onClose={() => setRenewing(null)}
        gymId={renewing?.id ?? null}
        gymName={renewing?.name}
        currentSub={renewing?.activeSubscription ? { ...renewing.activeSubscription, renewalDate: String(renewing.activeSubscription.renewalDate) } : null}
        initialMode={renewMode}
        onSuccess={load}
      />

      <RecordPaymentModal open={!!paying} onClose={() => setPaying(null)} invoice={paying} onSuccess={load} />

      <ToggleGymModal
        gym={toggling}
        onClose={() => setToggling(null)}
        onDone={load}
        onNeedsRenew={(g) => {
          setRenewMode('RENEW');
          setRenewing(g);
        }}
      />
      <DeleteGymModal gym={deleting} onClose={() => setDeleting(null)} onDeleted={load} />
    </>
  );
}
