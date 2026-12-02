'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Download,
  Search,
  Users as UsersIcon,
  Plus,
  Trash2,
  Power,
  Pencil,
  Mail,
  Phone,
  Building2,
  CalendarDays,
  X,
} from 'lucide-react';
import { App, Select, Table, Pagination, Tooltip } from 'antd';
import type { TableColumnsType } from 'antd';
import { Topbar } from '@/components/super-admin/header/Topbar';
import { initials } from '@/lib/formatters';
import { AddUserModal } from '@/components/super-admin/modals/AddUserModal';
import { usersApi, UserItem, UserRoleCounts } from '@/lib/api/superadmin/users.api';
import { gymsApi, GymData } from '@/lib/api/superadmin/gyms.api';
import { TableSkeleton } from '@/components/shared/skeletons';
import { useDebounce } from '@/hooks/useDebounce';
import { dashItem, dashStagger } from '@/components/shared/DashboardKit';

/* ------------------------------------------------------------------ */
/* Presentation helpers                                                */
/* ------------------------------------------------------------------ */

const ROLE_META: Record<string, { label: string; cls: string }> = {
  SUPER_ADMIN: { label: 'Super Admin', cls: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  GYM_ADMIN: { label: 'Gym Admin', cls: 'bg-primary-light text-primary-dark' },
  RECEPTIONIST: { label: 'Receptionist', cls: 'bg-info-light text-info' },
  TRAINER: { label: 'Trainer', cls: 'bg-warning-light text-warning' },
  UNASSIGNED: { label: 'No gym', cls: 'bg-gyment-bg text-gyment-muted dark:bg-white/[0.06]' },
};

const STATUS_META: Record<string, { label: string; dot: string; text: string }> = {
  ACTIVE: { label: 'Active', dot: 'bg-primary', text: 'text-primary-dark' },
  INACTIVE: { label: 'Inactive', dot: 'bg-stone-400', text: 'text-gyment-muted' },
  SUSPENDED: { label: 'Suspended', dot: 'bg-danger', text: 'text-danger' },
};

const roleMeta = (role: string) =>
  ROLE_META[role] || { label: role.replace(/_/g, ' ').toLowerCase().replace(/^\w/, (c) => c.toUpperCase()), cls: 'bg-gyment-bg text-gyment-text' };
const statusMeta = (status: string) => STATUS_META[status] || STATUS_META.INACTIVE;
const fmtDate = (d: string | Date) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

function RolePill({ role }: { role: string }) {
  const m = roleMeta(role);
  return <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11.5px] font-semibold whitespace-nowrap ${m.cls}`}>{m.label}</span>;
}

function StatusLabel({ status }: { status: string }) {
  const m = statusMeta(status);
  return (
    <span className={`inline-flex items-center gap-1.5 text-[12.5px] font-semibold whitespace-nowrap ${m.text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${m.dot}`} />
      {m.label}
    </span>
  );
}

function Avatar({ user, size = 'md' }: { user: UserItem; size?: 'md' | 'lg' }) {
  const isSuper = user.userType === 'SUPER_ADMIN';
  return (
    <span
      className={`${size === 'lg' ? 'w-11 h-11 text-[13px]' : 'w-10 h-10 text-[12px]'} shrink-0 rounded-full flex items-center justify-center font-bold ${
        isSuper ? 'bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' : 'bg-primary-light text-primary-dark'
      }`}
    >
      {initials(user.name)}
    </span>
  );
}

const iconAction =
  'g-glass w-8 h-8 rounded-full border transition-transform duration-150 hover:scale-110 active:scale-95 flex items-center justify-center text-gyment-muted transition-colors cursor-pointer';

const selectCls = 'auth-pill-select w-full sm:w-[130px]';

const EASE = [0.22, 1, 0.36, 1] as const;
const rowKeyOf = (u: UserItem) => `${u.userType}-${u.id}-${u.gymId || 'none'}`;

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function UsersPage() {
  const { message, modal } = App.useApp();
  const [isAddUserModalOpen, setIsAddUserModalOpen] = useState(false);

  const [users, setUsers] = useState<UserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [counts, setCounts] = useState<UserRoleCounts | null>(null);
  const [gymList, setGymList] = useState<GymData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [hasLoaded, setHasLoaded] = useState(false);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 400);
  const DEFAULT_ROLE = 'GYM_ADMIN';
  const [roleFilter, setRoleFilter] = useState<string>(DEFAULT_ROLE);
  const [gymFilter, setGymFilter] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [userToEdit, setUserToEdit] = useState<UserItem | null>(null);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [reloadKey, setReloadKey] = useState(0);

  const filters = useMemo(
    () => ({
      search: debouncedSearch.trim() || undefined,
      role: (roleFilter || undefined) as any,
      status: (statusFilter || undefined) as any,
      gymId: gymFilter || undefined,
    }),
    [debouncedSearch, roleFilter, statusFilter, gymFilter]
  );

  // Any filter change starts again from page 1
  useEffect(() => {
    setPage(1);
  }, [filters]);

  // Server-side search/filter/pagination. Stale requests are aborted so a slow
  // older response can never overwrite a newer one.
  const abortRef = useRef<AbortController | null>(null);
  useEffect(() => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);

    usersApi
      .getAll({ ...filters, page, limit: pageSize }, controller.signal)
      .then((res) => {
        if (!res.status) return;
        // Deleting the last row of a page: step back one page
        if (res.data.length === 0 && page > 1 && res.pagination.total > 0) {
          setPage(Math.max(1, res.pagination.totalPages));
          return;
        }
        setUsers(res.data);
        setTotal(res.pagination.total);
        setCounts(res.counts);
        setHasLoaded(true);
      })
      .catch((error: any) => {
        if (controller.signal.aborted || error?.name === 'CanceledError') return;
        message.error(error.response?.data?.message || error.message || 'Failed to fetch users');
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsLoading(false);
      });

    return () => controller.abort();
  }, [filters, page, pageSize, reloadKey, message]);

  const loadUsers = useCallback(() => setReloadKey((k) => k + 1), []);

  useEffect(() => {
    gymsApi
      .getAll()
      .then((res) => {
        if (res.status && Array.isArray(res.data)) setGymList(res.data);
      })
      .catch((error: any) => console.error('Failed to load gyms for filter:', error?.message));
  }, []);

  // Staggered row entrance; rows re-animate when the visible set changes
  const rowIndex = useMemo(() => {
    const m = new Map<string, number>();
    users.forEach((u, i) => m.set(rowKeyOf(u), i));
    return m;
  }, [users]);

  const tableComponents = useMemo(
    () => ({
      body: {
        row: (props: any) => {
          const i = rowIndex.get(props['data-row-key']) ?? 0;
          return (
            <motion.tr
              {...props}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: i * 0.04, ease: EASE }}
            />
          );
        },
      },
    }),
    [rowIndex]
  );

  const roleCounts = useMemo(() => {
    const c: Record<string, number> = {};
    if (counts) {
      Object.entries(counts).forEach(([k, v]) => (c[k] = v));
      c[''] = counts.ALL;
    }
    return c;
  }, [counts]);

  // The role tab is navigation, not a filter
  const hasFilters = !!(search || gymFilter || statusFilter);
  const clearFilters = () => {
    setSearch('');
    setGymFilter('');
    setStatusFilter('');
  };

  const handleCreateUser = () => {
    setUserToEdit(null);
    setIsAddUserModalOpen(true);
  };

  const handleEditUser = (user: UserItem) => {
    setUserToEdit(user);
    setIsAddUserModalOpen(true);
  };

  const handleToggleUserStatus = async (user: UserItem) => {
    try {
      const res = await usersApi.toggleStatus(user.id, user.userType);
      if (res.status) {
        message.success(res.message || 'User status updated');
        await loadUsers();
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || error.message || 'Failed to update user status');
    }
  };

  const handleDeleteUser = (user: UserItem) => {
    modal.confirm({
      title: `Delete "${user.name}"?`,
      content:
        user.userType === 'GYM_USER' && user.gymName
          ? `${user.name} will be removed from ${user.gymName}. If this is their only gym, their login (${user.email}) is deleted permanently.`
          : `The account "${user.email}" will be deleted permanently. This can't be undone.`,
      okText: 'Delete User',
      okType: 'danger',
      centered: true,
      onOk: async () => {
        try {
          const res = await usersApi.delete(user.id, user.userType, user.gymId);
          if (res.status) {
            message.success(res.message || 'User deleted successfully');
            await loadUsers();
          }
        } catch (error: any) {
          message.error(error.response?.data?.message || error.message || 'Failed to delete user');
        }
      },
    });
  };

  /** Downloads every user matching the current tab, search and filters as CSV. */
  const [isExporting, setIsExporting] = useState(false);
  const handleExport = async () => {
    if (total === 0) {
      message.info('No users to export for the current filters');
      return;
    }
    setIsExporting(true);
    let all: UserItem[] = [];
    try {
      const limit = 100;
      for (let p = 1; p <= Math.min(Math.ceil(total / limit), 50); p++) {
        const res = await usersApi.getAll({ ...filters, page: p, limit });
        all = all.concat(res.data);
        if (res.data.length < limit) break;
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || error.message || 'Export failed');
      setIsExporting(false);
      return;
    }
    setIsExporting(false);
    const filteredUsers = all;
    const header = ['Name', 'Email', 'Phone', 'Account type', 'Role', 'Gym', 'Status', 'Joined'];
    const rows = filteredUsers.map((u) => [
      u.name,
      u.email,
      u.phone || '',
      u.userType === 'SUPER_ADMIN' ? 'Super Admin' : 'Gym User',
      roleMeta(u.role).label,
      u.gymName || (u.userType === 'SUPER_ADMIN' ? 'Platform' : ''),
      statusMeta(u.status).label,
      new Date(u.createdAt).toISOString().slice(0, 10),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\r\n');
    const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `gyment-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    message.success(`Exported ${filteredUsers.length} user${filteredUsers.length === 1 ? '' : 's'}`);
  };

  const Actions = ({ user, compact }: { user: UserItem; compact?: boolean }) => {
    const isActive = user.status === 'ACTIVE';
    if (!compact) {
      return (
        <div className="flex items-center justify-end gap-1.5">
          <Tooltip title="Edit">
            <button type="button" onClick={() => handleEditUser(user)} className={`${iconAction} hover:text-gyment-text hover:border-stone-300`} aria-label="Edit user">
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
          <Tooltip title={isActive ? 'Deactivate' : 'Activate'}>
            <button
              type="button"
              onClick={() => handleToggleUserStatus(user)}
              className={`${iconAction} ${isActive ? 'hover:text-warning hover:border-warning/40' : 'text-primary hover:border-primary/40'}`}
              aria-label={isActive ? 'Deactivate user' : 'Activate user'}
            >
              <Power className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
          <Tooltip title="Delete">
            <button type="button" onClick={() => handleDeleteUser(user)} className={`${iconAction} hover:text-danger hover:border-danger/40 hover:bg-danger-light`} aria-label="Delete user">
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </Tooltip>
        </div>
      );
    }
    return (
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleEditUser(user)}
          className="flex-1 h-9 rounded-full border border-gyment-border dark:border-white/10 text-[12.5px] font-semibold text-gyment-text inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98]"
        >
          <Pencil className="w-3.5 h-3.5" /> Edit
        </button>
        <button
          type="button"
          onClick={() => handleToggleUserStatus(user)}
          className={`flex-1 h-9 rounded-full border text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer active:scale-[0.98] ${
            isActive ? 'border-gyment-border dark:border-white/10 text-gyment-text' : 'border-primary/40 text-primary-dark bg-primary-light'
          }`}
        >
          <Power className="w-3.5 h-3.5" /> {isActive ? 'Deactivate' : 'Activate'}
        </button>
        <button
          type="button"
          onClick={() => handleDeleteUser(user)}
          aria-label="Delete user"
          className="w-9 h-9 shrink-0 rounded-full border border-danger/30 text-danger flex items-center justify-center cursor-pointer active:scale-[0.98]"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  };

  const columns: TableColumnsType<UserItem> = [
    {
      title: 'User',
      dataIndex: 'name',
      key: 'name',
      render: (_, user) => (
        <div className="flex items-center gap-3 min-w-0">
          <Avatar user={user} />
          <div className="min-w-0">
            <div className="font-semibold text-gyment-text truncate">{user.name}</div>
            <div className="text-[12px] text-gyment-muted truncate">{user.email}</div>
          </div>
        </div>
      ),
    },
    {
      title: 'Phone',
      key: 'phone',
      render: (_, user) => <span className="tabular-nums text-gyment-text whitespace-nowrap">{user.phone || '—'}</span>,
    },
    {
      title: 'Role',
      dataIndex: 'role',
      key: 'role',
      render: (role) => <RolePill role={role} />,
    },
    {
      title: 'Gym',
      dataIndex: 'gymName',
      key: 'gymName',
      render: (gymName, user) =>
        user.userType === 'SUPER_ADMIN' ? (
          <span className="text-gyment-muted">Platform</span>
        ) : gymName ? (
          <span className="text-gyment-text">{gymName}</span>
        ) : (
          <span className="text-gyment-muted italic">Unassigned</span>
        ),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <StatusLabel status={status} />,
    },
    {
      title: 'Joined',
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (createdAt) => <span className="text-gyment-muted whitespace-nowrap">{fmtDate(createdAt)}</span>,
    },
    {
      title: '',
      key: 'actions',
      align: 'right',
      width: 130,
      render: (_, user) => <Actions user={user} />,
    },
  ];

  const roleTabs = [
    { value: 'GYM_ADMIN', label: 'Gym admins' },
    { value: 'TRAINER', label: 'Trainers' },
    { value: 'RECEPTIONIST', label: 'Receptionists' },
    { value: 'SUPER_ADMIN', label: 'Super admins' },
    { value: '', label: 'All' },
  ];

  const emptyState = (
    <div className="flex flex-col items-center text-center py-12 px-4">
      <span className="w-14 h-14 rounded-2xl bg-primary-light text-primary-dark flex items-center justify-center mb-4">
        <UsersIcon className="w-6 h-6" />
      </span>
      <div className="font-semibold text-[15px] text-gyment-text">No users found</div>
      <div className="mt-1 text-[13px] text-gyment-muted max-w-sm">
        {hasFilters ? 'Nothing matches your search or filters.' : 'Add your first user to get started.'}
      </div>
      <button
        type="button"
        onClick={hasFilters ? clearFilters : handleCreateUser}
        className="mt-4 h-9 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
      >
        {hasFilters ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
        {hasFilters ? 'Clear filters' : 'Add user'}
      </button>
    </div>
  );

  const showSkeleton = isLoading && !hasLoaded;

  return (
    <>
      <Topbar
        title="Users"
        subtitle="Super admins and gym staff across every gym."
        actions={
          <>
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="disabled:opacity-60 g-glass h-10 px-4 rounded-full border text-[13.5px] font-semibold text-gyment-text inline-flex items-center justify-center gap-2 cursor-pointer transition-colors hover:border-primary/40"
            >
              <Download className={`w-4 h-4 ${isExporting ? 'animate-bounce' : ''}`} />
              {isExporting ? 'Exporting…' : 'Export'}
            </button>
            <button
              type="button"
              onClick={handleCreateUser}
              className="group h-10 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors active:scale-[0.98]"
            >
              <Plus className="w-4 h-4 transition-transform duration-200 group-hover:rotate-90" />
              Add User
            </button>
          </>
        }
      />

      <motion.main
        variants={dashStagger}
        initial="hidden"
        animate="show"
        className="users-page w-full max-w-[1600px] px-4 sm:px-6 lg:px-8 pt-1 pb-8 space-y-4"
      >
        {/* Toolbar — one row on wide screens, stacks on smaller ones */}
        <motion.section variants={dashItem} className="flex flex-col xl:flex-row xl:items-center gap-2.5">
          {/* Role tabs */}
          <div className="-mx-4 px-4 sm:mx-0 sm:px-0 overflow-x-auto [scrollbar-width:none] shrink-0">
            <div className="g-glass inline-flex p-1 rounded-full border">
              {roleTabs.map((t) => {
                const active = roleFilter === t.value;
                return (
                  <motion.button
                    key={t.label}
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => setRoleFilter(t.value)}
                    className={`relative h-8 px-3.5 rounded-full text-[12.5px] font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                      active ? 'text-white' : 'text-gyment-muted hover:text-gyment-text'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="users-role-tab"
                        transition={{ type: 'spring', stiffness: 450, damping: 38 }}
                        className="absolute inset-0 rounded-full bg-primary"
                      />
                    )}
                    <span className="relative inline-flex items-center gap-1.5">
                      {t.label}
                      <span className={`text-[11px] tabular-nums ${active ? 'text-white/85' : 'text-gyment-muted/70'}`}>
                        {roleCounts[t.value] ?? 0}
                      </span>
                    </span>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Search + filters */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 xl:flex-1 xl:min-w-0">
            <label className="group relative w-full sm:w-[240px] xl:w-auto xl:flex-1 xl:max-w-[280px]">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-gyment-muted group-focus-within:text-primary transition-colors" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, email or phone"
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
                placeholder="Status"
                value={statusFilter || undefined}
                onChange={(val) => setStatusFilter(val || '')}
                className={selectCls}
                options={[
                  { value: 'ACTIVE', label: 'Active' },
                  { value: 'INACTIVE', label: 'Inactive' },
                  { value: 'SUSPENDED', label: 'Suspended' },
                ]}
              />
              <Select
                allowClear
                showSearch
                placeholder="Gym"
                optionFilterProp="label"
                value={gymFilter || undefined}
                onChange={(val) => setGymFilter(val || '')}
                className={`${selectCls} sm:w-[160px]`}
                options={gymList.map((g) => ({ value: g.id, label: g.name }))}
              />
            </div>

            <div className="sm:ml-auto flex items-center justify-between sm:justify-end gap-3 px-1 shrink-0">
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
            <TableSkeleton rows={6} columns={6} />
          ) : (
            <Table<UserItem>
              className="users-table"
              columns={columns}
              dataSource={users}
              rowKey={rowKeyOf}
              components={tableComponents}
              loading={isLoading}
              pagination={{
                current: page,
                pageSize,
                total,
                onChange: (p, s) => {
                  setPage(p);
                  setPageSize(s);
                },
                showSizeChanger: true,
                showTotal: (total, range) => `${range[0]}–${range[1]} of ${total}`,
                className: '!px-5',
              }}
              locale={{ emptyText: emptyState }}
            />
          )}
        </motion.section>

        {/* Mobile / tablet cards */}
        <motion.section variants={dashItem} className="lg:hidden space-y-3">
          {showSkeleton ? (
            Array.from({ length: 4 }).map((_, i) => <div key={i} className="g-card h-[170px] animate-pulse" />)
          ) : users.length === 0 ? (
            <div className="g-card">{emptyState}</div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <AnimatePresence mode="popLayout" initial={false}>
                {users.map((user, i) => (
                  <motion.article
                    key={rowKeyOf(user)}
                    layout
                    initial={{ opacity: 0, y: 14, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.35, delay: i * 0.04, ease: EASE }}
                    className="g-card p-4 flex flex-col gap-3.5"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar user={user} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[14.5px] text-gyment-text truncate">{user.name}</span>
                          <StatusLabel status={user.status} />
                        </div>
                        <div className="mt-1.5">
                          <RolePill role={user.role} />
                        </div>
                      </div>
                    </div>

                    <dl className="grid grid-cols-1 gap-1.5 text-[12.5px]">
                      <div className="flex items-center gap-2 min-w-0 text-gyment-text">
                        <Mail className="w-3.5 h-3.5 shrink-0 text-gyment-muted" />
                        <span className="truncate">{user.email}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gyment-text">
                        <Phone className="w-3.5 h-3.5 shrink-0 text-gyment-muted" />
                        <span className="tabular-nums">{user.phone || '—'}</span>
                      </div>
                      <div className="flex items-center gap-2 min-w-0 text-gyment-text">
                        <Building2 className="w-3.5 h-3.5 shrink-0 text-gyment-muted" />
                        <span className="truncate">
                          {user.userType === 'SUPER_ADMIN' ? 'Platform' : user.gymName || 'Unassigned'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 text-gyment-muted">
                        <CalendarDays className="w-3.5 h-3.5 shrink-0" />
                        <span>Joined {fmtDate(user.createdAt)}</span>
                      </div>
                    </dl>

                    <div className="pt-3 border-t border-gyment-border dark:border-white/[0.06]">
                      <Actions user={user} compact />
                    </div>
                  </motion.article>
                ))}
                </AnimatePresence>
              </div>

              {total > pageSize && (
                <div className="flex justify-center pt-1">
                  <Pagination
                    simple
                    current={page}
                    pageSize={pageSize}
                    total={total}
                    onChange={(p) => {
                      setPage(p);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                </div>
              )}
            </>
          )}
        </motion.section>
      </motion.main>

      <AddUserModal
        open={isAddUserModalOpen}
        onClose={() => {
          setIsAddUserModalOpen(false);
          setUserToEdit(null);
        }}
        userToEdit={userToEdit}
        onSuccess={loadUsers}
      />
    </>
  );
}
