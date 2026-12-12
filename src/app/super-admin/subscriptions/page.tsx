'use client';

import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { waTo } from '@/lib/share/workoutMessages';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { App, Dropdown, Select, Table, Tooltip } from 'antd';
import type { MenuProps, TableColumnsType } from 'antd';
import { AlarmClock, Ban, CalendarPlus, CreditCard, Download, FileText, IndianRupee, MoreHorizontal, Receipt, RefreshCw, Repeat, Search, Settings2, TriangleAlert, Wallet, X } from 'lucide-react';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { RenewGymSubscriptionModal } from '@/components/super-admin/gyms/RenewGymSubscriptionModal';
import { ExtendModal } from '@/components/super-admin/billing/ExtendModal';
import { ReasonModal } from '@/components/super-admin/billing/ReasonModal';
import { RecordPaymentModal } from '@/components/super-admin/billing/RecordPaymentModal';
import { InvoiceModal } from '@/components/super-admin/billing/InvoiceModal';
import { PaidBar, PaymentFlag, fmtDate, fmtMoney } from '@/components/super-admin/billing/BillingKit';
import { ModalShell, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { TableSkeleton } from '@/components/shared/skeletons';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';
import { useDebounce } from '@/hooks/useDebounce';
import { subscriptionsApi, SubscriptionItem, SubscriptionKPIs, ExpireSubscriptionsResult } from '@/lib/api/superadmin/subscriptions.api';
import { plansApi, PlanData } from '@/lib/api/superadmin/plans.api';
import { reportsApi } from '@/lib/api/superadmin/reports.api';
import { isDue, BillingTile } from '@/components/super-admin/subscriptions/SubscriptionParts';

const STATUS_TABS = [
  { value: '', label: 'All' },
  { value: 'ACTIVE', label: 'Active' },
  { value: 'TRIAL', label: 'Trial' },
  { value: 'PAST_DUE', label: 'Grace' },
  { value: 'EXPIRED', label: 'Expired' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const glassBtn =
  'g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center justify-center gap-2 cursor-pointer transition-colors hover:border-primary/40 disabled:opacity-60';
const iconBtn =
  'g-glass w-8 h-8 rounded-full border flex items-center justify-center text-gyment-muted hover:text-primary-dark hover:border-primary/40 cursor-pointer transition-colors';
const selectCls = 'auth-pill-select w-full sm:w-[140px]';

/* ---------- Billing strip (compact, clickable filters) ---------- */

export default function SubscriptionsPage() {
  const router = useRouter();
  const { message } = App.useApp();

  const [subscriptions, setSubscriptions] = useState<SubscriptionItem[]>([]);
  const [plans, setPlans] = useState<PlanData[]>([]);
  const [kpis, setKpis] = useState<SubscriptionKPIs | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // "now" for countdowns, fixed per page load (keeps render pure)
  const [nowMs] = useState(() => Date.now());
  const [hasLoaded, setHasLoaded] = useState(false);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);
  const [statusFilter, setStatusFilter] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [paymentFilter, setPaymentFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Modals
  const [paying, setPaying] = useState<SubscriptionItem | null>(null);
  const [invoiceId, setInvoiceId] = useState<string | null>(null);
  const [renewing, setRenewing] = useState<SubscriptionItem | null>(null);
  const [renewMode, setRenewMode] = useState<'RENEW' | 'UPGRADE'>('RENEW');
  const [extending, setExtending] = useState<SubscriptionItem | null>(null);
  const [cancelling, setCancelling] = useState<SubscriptionItem | null>(null);
  const [checkOpen, setCheckOpen] = useState(false);
  const [checkResult, setCheckResult] = useState<ExpireSubscriptionsResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await subscriptionsApi.getAll({
        search: debouncedSearch.trim() || undefined,
        planId: planFilter || undefined,
        status: statusFilter || undefined,
        payment: paymentFilter || undefined,
      });
      if (res.status && res.data) {
        setSubscriptions(res.data.subscriptions || []);
        setKpis(res.data.kpis || null);
      }
    } catch (error) {
      message.error((error as Error).message || 'Failed to load subscriptions');
    } finally {
      setIsLoading(false);
      setHasLoaded(true);
    }
  }, [debouncedSearch, planFilter, statusFilter, paymentFilter, message]);

  useEffect(() => {
    const t = setTimeout(load, 0);
    return () => clearTimeout(t);
  }, [load]);

  // Back to page 1 whenever the filters change (adjusted during render, no extra effect pass)
  const filterKey = `${debouncedSearch}|${planFilter}|${statusFilter}|${paymentFilter}`;
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);
  if (lastFilterKey !== filterKey) {
    setLastFilterKey(filterKey);
    setPage(1);
  }

  useEffect(() => {
    plansApi
      .getAll()
      .then((r) => r.status && Array.isArray(r.data) && setPlans(r.data))
      .catch(() => undefined);
  }, []);

  const hasFilters = !!(search || statusFilter || planFilter || paymentFilter);
  const clearFilters = () => {
    setSearch('');
    setStatusFilter('');
    setPlanFilter('');
    setPaymentFilter('');
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const res = await reportsApi.exportData('subscriptions');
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
      message.error('Failed to export subscriptions');
    } finally {
      setExporting(false);
    }
  };

  const runCheck = async () => {
    try {
      setBusy(true);
      const res = await subscriptionsApi.processExpired();
      if (res.status && res.data) {
        setCheckResult(res.data);
        await load();
      }
    } catch (e) {
      message.error((e as Error)?.message || 'Billing check failed');
    } finally {
      setBusy(false);
    }
  };

  const menuFor = (sub: SubscriptionItem): MenuProps['items'] => {
    const live = sub.status === 'ACTIVE' || sub.status === 'TRIAL' || sub.status === 'PAST_DUE';
    const latest = sub.isLatest !== false;
    return [
      { key: 'invoice', icon: <FileText className="w-4 h-4" />, label: 'View invoice', onClick: () => setInvoiceId(sub.id) },
      ...(isDue(sub) ? [{ key: 'pay', icon: <Receipt className="w-4 h-4" />, label: 'Record payment', onClick: () => setPaying(sub) }] : []),
      { type: 'divider' as const },
      ...(latest ? [{ key: 'renew', icon: <RefreshCw className="w-4 h-4" />, label: 'Renew', onClick: () => { setRenewMode('RENEW'); setRenewing(sub); } }] : []),
      ...(latest && sub.status === 'ACTIVE' && new Date(sub.startDate).getTime() <= nowMs ? [{ key: 'upgrade', icon: <Repeat className="w-4 h-4" />, label: 'Upgrade plan', onClick: () => { setRenewMode('UPGRADE'); setRenewing(sub); } }] : []),
      ...(latest && live ? [{ key: 'extend', icon: <CalendarPlus className="w-4 h-4" />, label: 'Extend for free', onClick: () => setExtending(sub) }] : []),
      { key: 'gym', icon: <Wallet className="w-4 h-4" />, label: 'Gym billing history', onClick: () => router.push(`/super-admin/gyms/${sub.gymId}#billing`) },
      ...(sub.contactPhone ? [{ key: 'wa', icon: <WhatsAppIcon className="w-4 h-4" />, label: 'WhatsApp the owner', onClick: () => window.open(waTo(sub.contactPhone, `Hi, this is the Gyment team about ${sub.gymName}. `), '_blank', 'noopener') }] : []),
      ...(live
        ? [
            { type: 'divider' as const },
            { key: 'cancel', danger: true, icon: <Ban className="w-4 h-4" />, label: 'Cancel subscription', onClick: () => setCancelling(sub) },
          ]
        : []),
    ];
  };

  const columns: TableColumnsType<SubscriptionItem> = [
    {
      title: 'Gym',
      key: 'gym',
      render: (_, s) => (
        <div className="min-w-0">
          <Link href={`/super-admin/gyms/${s.gymId}`} className="block font-semibold !text-gyment-text hover:!text-primary-dark hover:underline underline-offset-2 truncate max-w-[220px]">{s.gymName}</Link>
          <div className="text-[12px] text-gyment-muted">{s.gymCode}{s.ownerName ? ` · ${s.ownerName}` : ''}</div>
        </div>
      ),
    },
    {
      title: 'Plan',
      key: 'plan',
      render: (_, s) => (
        <div>
          <div className="font-medium text-gyment-text">{s.planName}</div>
          <div className="text-[12px] text-gyment-muted">{s.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'}</div>
        </div>
      ),
    },
    {
      title: 'Period',
      key: 'period',
      render: (_, s) => {
        const days = Math.ceil((new Date(s.renewalDate).getTime() - nowMs) / 86_400_000);
        const live = s.status === 'ACTIVE' || s.status === 'TRIAL';
        return (
          <div>
            <div className="text-[13px] text-gyment-text whitespace-nowrap">
              {fmtDate(s.startDate, false)} – {fmtDate(s.renewalDate)}
            </div>
            {live && days >= 0 && days <= 30 && <div className={`text-[12px] ${days <= 7 ? 'text-amber-700 dark:text-amber-300' : 'text-gyment-muted'}`}>{days === 0 ? 'Ends today' : `${days} days left`}</div>}
          </div>
        );
      },
    },
    {
      title: 'Invoice',
      key: 'invoice',
      width: 200,
      render: (_, s) => {
        const free = s.price <= 0 || s.paymentStatus === 'WAIVED';
        return (
          <button type="button" onClick={() => setInvoiceId(s.id)} className="w-full text-left cursor-pointer group">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-semibold text-gyment-text tabular-nums group-hover:text-primary-dark">{fmtMoney(s.price)}</span>
              {!free && (s.amountDue ?? 0) > 0 && <span className="text-[12px] text-gyment-muted tabular-nums">{fmtMoney(s.amountDue)} due</span>}
            </div>
            {!free && <div className="mt-1.5"><PaidBar paid={s.amountPaid ?? 0} total={s.price} /></div>}
            <div className="text-[11.5px] text-gyment-muted mt-1">{s.invoiceNo ?? (s.paymentStatus === 'WAIVED' ? s.waivedReason ?? 'Waived' : 'No invoice')}</div>
          </button>
        );
      },
    },
    {
      title: 'Payment',
      key: 'payment',
      render: (_, s) => <PaymentFlag flag={s.billingFlag ?? s.paymentStatus ?? 'PAID'} />,
    },
    {
      title: 'Status',
      key: 'status',
      render: (_, s) => <StatusBadge status={s.status} />,
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      render: (_, s) => (
        <div className="flex items-center justify-end gap-1.5">
          {isDue(s) ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setPaying(s)}
              className="h-8 px-3 rounded-full bg-primary hover:bg-primary-dark text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <IndianRupee className="w-3.5 h-3.5" /> Record
            </motion.button>
          ) : s.isLatest !== false ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => { setRenewMode('RENEW'); setRenewing(s); }}
              className="g-glass h-8 px-3 rounded-full border text-[12.5px] font-semibold text-gyment-text inline-flex items-center gap-1.5 cursor-pointer hover:border-primary/40 transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Renew
            </motion.button>
          ) : (
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => setInvoiceId(s.id)}
              className="g-glass h-8 px-3 rounded-full border text-[12.5px] font-semibold text-gyment-text inline-flex items-center gap-1.5 cursor-pointer hover:border-primary/40 transition-colors"
            >
              <FileText className="w-3.5 h-3.5" /> Invoice
            </motion.button>
          )}
          <Dropdown menu={{ items: menuFor(s) }} trigger={['click']} placement="bottomRight">
            <button type="button" aria-label="More actions" className={iconBtn}>
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </Dropdown>
        </div>
      ),
    },
  ];

  const paged = useMemo(() => subscriptions.slice((page - 1) * pageSize, page * pageSize), [subscriptions, page, pageSize]);
  const showSkeleton = isLoading && !hasLoaded;

  const emptyState = (
    <div className="flex flex-col items-center py-10">
      <CreditCard className="w-9 h-9 mb-3 text-gyment-muted/50" />
      <div className="font-semibold text-[14px] text-gyment-text">No subscriptions found</div>
      <div className="text-[12.5px] text-gyment-muted mt-0.5">{hasFilters ? 'Try clearing the filters.' : 'Subscriptions appear when you add a gym.'}</div>
    </div>
  );

  return (
    <>
      <Topbar
        title="Subscriptions"
        subtitle="Invoices, payments and renewals for every gym."
        actions={
          <>
            <Tooltip title="Grace period, reminders and your UPI details">
              <Link href="/super-admin/settings#billing" className={`${glassBtn} !px-3 sm:!px-4`}>
                <Settings2 className="w-4 h-4" />
                <span className="hidden md:inline">Billing settings</span>
              </Link>
            </Tooltip>
            <button type="button" onClick={() => { setCheckResult(null); setCheckOpen(true); }} className={`${glassBtn} !px-3 sm:!px-4`}>
              <AlarmClock className="w-4 h-4" />
              <span className="hidden md:inline">Run billing check</span>
            </button>
            <button type="button" onClick={handleExport} disabled={exporting} className={`${glassBtn} !px-3 sm:!px-4`}>
              <Download className={`w-4 h-4 ${exporting ? 'animate-bounce' : ''}`} />
              <span className="hidden md:inline">Export</span>
            </button>
          </>
        }
      />

      <motion.main variants={dashStagger} initial="hidden" animate="show" className="w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8 space-y-4">
        {/* Billing strip */}
        <motion.section variants={dashStagger} className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          <BillingTile
            icon={IndianRupee}
            tone="green"
            label="Collected"
            hint="this month"
            value={kpis ? fmtMoney(kpis.collectedThisMonth ?? 0) : '—'}
          />
          <BillingTile
            icon={Wallet}
            tone="amber"
            label="Outstanding"
            hint="unpaid invoices"
            value={kpis ? fmtMoney(kpis.outstanding ?? 0) : '—'}
            active={paymentFilter === 'UNPAID'}
            onClick={() => setPaymentFilter(paymentFilter === 'UNPAID' ? '' : 'UNPAID')}
          />
          <BillingTile
            icon={TriangleAlert}
            tone="red"
            label="Overdue"
            hint="past due date"
            value={kpis?.overdueInvoices ?? '—'}
            active={paymentFilter === 'OVERDUE'}
            onClick={() => setPaymentFilter(paymentFilter === 'OVERDUE' ? '' : 'OVERDUE')}
          />
          <BillingTile
            icon={AlarmClock}
            tone="neutral"
            label="Renewals"
            hint="ending in 30 days"
            value={kpis?.expiringSubs ?? '—'}
            active={statusFilter === 'EXPIRING'}
            onClick={() => setStatusFilter(statusFilter === 'EXPIRING' ? '' : 'EXPIRING')}
          />
        </motion.section>

        {/* Toolbar */}
        <motion.section variants={dashItem} className="flex flex-col xl:flex-row xl:items-center gap-2.5">
          <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] shrink-0">
            <div className="g-glass inline-flex p-1 rounded-full border">
              {STATUS_TABS.map((t) => {
                const active = statusFilter === t.value;
                return (
                  <motion.button
                    key={t.label}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setStatusFilter(t.value)}
                    className={`relative h-8 px-3.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${active ? 'text-white' : 'text-gyment-muted hover:text-gyment-text'}`}
                  >
                    {active && <motion.span layoutId="subs-status-tab" transition={{ type: 'spring', stiffness: 450, damping: 38 }} className="absolute inset-0 rounded-full bg-primary" />}
                    <span className="relative">{t.label}</span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2 xl:flex-1 xl:min-w-0">
            <label className="group relative w-full sm:w-[240px] xl:w-auto xl:flex-1 xl:max-w-[280px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gyment-muted group-focus-within:text-primary transition-colors" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search gym, code or owner"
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
                placeholder="Payment"
                value={paymentFilter || undefined}
                onChange={(v) => setPaymentFilter(v || '')}
                className={selectCls}
                options={[
                  { value: 'UNPAID', label: 'Unpaid' },
                  { value: 'OVERDUE', label: 'Overdue' },
                  { value: 'PAID', label: 'Paid' },
                  { value: 'WAIVED', label: 'Waived' },
                ]}
              />
              <Select
                allowClear
                placeholder="Plan"
                value={planFilter || undefined}
                onChange={(v) => setPlanFilter(v || '')}
                className={selectCls}
                options={plans.map((p) => ({ value: p.id, label: p.name }))}
              />
            </div>

            <div className="sm:ml-auto flex items-center justify-between sm:justify-end gap-3 px-1 shrink-0">
              <span className="text-[12.5px] text-gyment-muted tabular-nums">{subscriptions.length} {subscriptions.length === 1 ? 'record' : 'records'}</span>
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
            <Table<SubscriptionItem>
              className="users-table"
              columns={columns}
              dataSource={subscriptions}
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
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="g-card h-[180px] animate-pulse" />)
          ) : subscriptions.length === 0 ? (
            <div className="g-card">{emptyState}</div>
          ) : (
            <>
              <AnimatePresence initial={false}>
                {paged.map((s, i) => (
                  <motion.article
                    key={s.id}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ delay: i * 0.03 }}
                    className="g-card p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link href={`/super-admin/gyms/${s.gymId}`} className="block font-semibold text-[14.5px] !text-gyment-text hover:!text-primary-dark truncate">{s.gymName}</Link>
                        <div className="text-[12px] text-gyment-muted">
                          {s.planName} · {s.billingCycle === 'YEARLY' ? 'Yearly' : 'Monthly'} · {s.gymCode}
                        </div>
                      </div>
                      <PaymentFlag flag={s.billingFlag ?? s.paymentStatus ?? 'PAID'} />
                    </div>
                    <button type="button" onClick={() => setInvoiceId(s.id)} className="text-left cursor-pointer">
                      <div className="flex items-baseline justify-between text-[13px]">
                        <span className="font-semibold text-gyment-text tabular-nums">{fmtMoney(s.price)}</span>
                        <span className="text-gyment-muted">{fmtDate(s.startDate, false)} – {fmtDate(s.renewalDate)}</span>
                      </div>
                      {s.price > 0 && s.paymentStatus !== 'WAIVED' && (
                        <div className="mt-2">
                          <PaidBar paid={s.amountPaid ?? 0} total={s.price} />
                          <div className="mt-1 flex justify-between text-[11.5px] text-gyment-muted tabular-nums">
                            <span>Paid {fmtMoney(s.amountPaid ?? 0)}</span>
                            <span>{(s.amountDue ?? 0) > 0 ? `${fmtMoney(s.amountDue)} due` : s.invoiceNo}</span>
                          </div>
                        </div>
                      )}
                    </button>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={s.status} />
                      <div className="ml-auto flex items-center gap-1.5">
                        {isDue(s) ? (
                          <button type="button" onClick={() => setPaying(s)} className="h-9 px-3.5 rounded-full bg-primary text-white text-[12.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
                            <IndianRupee className="w-3.5 h-3.5" /> Record payment
                          </button>
                        ) : s.isLatest === false ? (
                          <button type="button" onClick={() => setInvoiceId(s.id)} className="g-glass h-9 px-3.5 rounded-full border text-[12.5px] font-semibold text-gyment-text inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
                            <FileText className="w-3.5 h-3.5" /> Invoice
                          </button>
                        ) : (
                          <button type="button" onClick={() => { setRenewMode('RENEW'); setRenewing(s); }} className="g-glass h-9 px-3.5 rounded-full border text-[12.5px] font-semibold text-gyment-text inline-flex items-center gap-1.5 cursor-pointer active:scale-[0.98]">
                            <RefreshCw className="w-3.5 h-3.5" /> Renew
                          </button>
                        )}
                        <Dropdown menu={{ items: menuFor(s) }} trigger={['click']} placement="bottomRight">
                          <button type="button" aria-label="More actions" className={`${iconBtn} !w-9 !h-9`}>
                            <MoreHorizontal className="w-4 h-4" />
                          </button>
                        </Dropdown>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </AnimatePresence>
              {subscriptions.length > pageSize && (
                <div className="flex items-center justify-between pt-1">
                  <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)} className={`${glassBtn} !h-9 disabled:opacity-40`}>Previous</button>
                  <span className="text-[12.5px] text-gyment-muted tabular-nums">
                    {page} / {Math.ceil(subscriptions.length / pageSize)}
                  </span>
                  <button type="button" disabled={page * pageSize >= subscriptions.length} onClick={() => setPage(page + 1)} className={`${glassBtn} !h-9 disabled:opacity-40`}>Next</button>
                </div>
              )}
            </>
          )}
        </motion.section>
      </motion.main>

      {/* ---------------- Modals ---------------- */}
      <RecordPaymentModal
        open={!!paying}
        onClose={() => setPaying(null)}
        invoice={paying}
        onSuccess={load}
      />

      <InvoiceModal open={!!invoiceId} onClose={() => setInvoiceId(null)} subscriptionId={invoiceId} onChanged={load} />

      <RenewGymSubscriptionModal
        open={!!renewing}
        onClose={() => setRenewing(null)}
        gymId={renewing?.gymId ?? null}
        gymName={renewing?.gymName}
        currentSub={renewing}
        initialMode={renewMode}
        onSuccess={load}
      />

      <ExtendModal sub={extending} onClose={() => setExtending(null)} onDone={load} />

      <ReasonModal
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        kind="cancel"
        title="Cancel this subscription?"
        subtitle={cancelling ? `${cancelling.gymName} · ${cancelling.planName}` : undefined}
        summary={
          cancelling && (
            <p className="m-0">
              Ends the {fmtDate(cancelling.startDate, false)} – {fmtDate(cancelling.renewalDate)} period now
              {(cancelling.amountDue ?? 0) > 0 ? <> and drops <b>{fmtMoney(cancelling.amountDue)}</b> from Outstanding</> : null}.
            </p>
          )
        }
        onConfirm={async (reason) => {
          const r = await subscriptionsApi.cancel(cancelling!.id, reason);
          message.success(r.message || 'Cancelled');
          load();
        }}
      />

      {/* Billing check */}
      <ModalShell
        open={checkOpen}
        onClose={() => setCheckOpen(false)}
        width={500}
        title="Run billing check"
        subtitle="The same check runs automatically every day at 5:30 AM."
        footer={
          checkResult ? (
            <button type="button" onClick={() => setCheckOpen(false)} className={modalPrimaryBtn}>Done</button>
          ) : (
            <>
              <button type="button" onClick={() => setCheckOpen(false)} className={modalCancelBtn} disabled={busy}>Cancel</button>
              <button type="button" onClick={runCheck} disabled={busy} className={modalPrimaryBtn}>
                <AlarmClock className={`w-4 h-4 ${busy ? 'animate-pulse' : ''}`} /> {busy ? 'Checking…' : 'Run now'}
              </button>
            </>
          )
        }
      >
        {checkResult ? (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              {[
                { l: 'Into grace', v: checkResult.pastDueCount },
                { l: 'Expired', v: checkResult.expiredCount },
                { l: 'Gyms suspended', v: checkResult.suspendedGymCount },
              ].map((x) => (
                <div key={x.l} className="rounded-xl bg-primary-light/40 dark:bg-primary/10 px-3 py-2.5">
                  <div className="text-[20px] font-semibold text-gyment-text tabular-nums">{x.v}</div>
                  <div className="text-[12px] text-gyment-muted">{x.l}</div>
                </div>
              ))}
            </div>
            {checkResult.changes.length === 0 ? (
              <p className="m-0 text-[13px] text-gyment-muted">Everything is up to date — nothing changed.</p>
            ) : (
              <ul className="m-0 p-0 list-none max-h-[220px] overflow-y-auto divide-y divide-primary/10">
                {checkResult.changes.map((c) => (
                  <li key={c.id} className="py-2 flex items-center justify-between gap-3 text-[13px]">
                    <span className="truncate text-gyment-text">{c.gymName}</span>
                    <span className="shrink-0 text-gyment-muted">
                      {c.from.replace('_', ' ').toLowerCase()} → <b className="text-gyment-text">{c.to === 'PAST_DUE' ? 'grace' : c.to.toLowerCase()}</b>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <ul className="m-0 pl-4 space-y-1.5 text-[13.5px] text-gyment-text leading-relaxed">
            <li>Unpaid invoices past their due date, and periods that ended without a renewal, move into the <b>grace period</b>. The gym keeps working.</li>
            <li>When the grace period runs out, the subscription <b>expires</b> and the gym is suspended. Its data is kept.</li>
            <li>Running it more than once is safe — nothing is applied twice.</li>
          </ul>
        )}
      </ModalShell>
    </>
  );
}
