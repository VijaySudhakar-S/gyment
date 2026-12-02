'use client';

import React, { useState, useEffect } from 'react';
import { Modal, Select, App } from 'antd';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Copy, X } from 'lucide-react';
import { UserTypeCategory, GymRole } from '@/types/user';
import { usersApi } from '@/lib/api/superadmin/users.api';
import { gymsApi, GymData } from '@/lib/api/superadmin/gyms.api';
import { AddUserModalProps } from '@/types/modals';

interface CreatedInfo {
  name: string;
  email: string;
  generatedPassword: string | null;
  usedCustomPassword: boolean;
  linkedToExistingAccount: boolean;
  isSuperAdmin: boolean;
}

const EASE = [0.22, 1, 0.36, 1] as const;
const GYM_ROLE_VALUES: GymRole[] = ['GYM_ADMIN', 'TRAINER', 'RECEPTIONIST'];

const ROLE_OPTIONS: { value: GymRole; label: string; hint: string }[] = [
  { value: 'GYM_ADMIN', label: 'Admin', hint: 'Owner / manager' },
  { value: 'TRAINER', label: 'Trainer', hint: 'Coaches members' },
  { value: 'RECEPTIONIST', label: 'Front desk', hint: 'Receptionist' },
];

export const AddUserModal: React.FC<AddUserModalProps> = ({ open, onClose, userToEdit, onSuccess }) => {
  const { message } = App.useApp();
  const [gymList, setGymList] = useState<GymData[]>([]);

  const [userType, setUserType] = useState<UserTypeCategory>('GYM_USER');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [selectedGymId, setSelectedGymId] = useState<string>('');
  const [selectedRole, setSelectedRole] = useState<GymRole>('GYM_ADMIN');
  const [password, setPassword] = useState('');
  const [isGymsLoading, setIsGymsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [created, setCreated] = useState<CreatedInfo | null>(null);
  const [copied, setCopied] = useState<'email' | 'password' | null>(null);

  // Start fresh every time the modal opens
  useEffect(() => {
    if (open) {
      setCreated(null);
      setCopied(null);
    }
  }, [open]);

  const copy = async (text: string, field: 'email' | 'password') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(field);
      setTimeout(() => setCopied(null), 1800);
    } catch {
      message.error('Could not copy to clipboard');
    }
  };

  // Load gym choices directly from API
  useEffect(() => {
    if (open) {
      setIsGymsLoading(true);
      gymsApi.getAll()
        .then((res) => {
          if (res.status && Array.isArray(res.data)) {
            setGymList(res.data);
            if (res.data.length > 0 && !selectedGymId) {
              setSelectedGymId(res.data[0].id);
            }
          }
        })
        .catch((err) => console.error('Failed to load gym options:', err))
        .finally(() => setIsGymsLoading(false));
    }
  }, [open, selectedGymId]);

  useEffect(() => {
    if (userToEdit) {
      setUserType(userToEdit.userType);
      setName(userToEdit.name || '');
      setEmail(userToEdit.email || '');
      setPhone(userToEdit.phone || '');
      setSelectedGymId(userToEdit.gymId || '');
      setSelectedRole(GYM_ROLE_VALUES.includes(userToEdit.role as GymRole) ? (userToEdit.role as GymRole) : 'GYM_ADMIN');
      setPassword('');
    } else {
      setUserType('GYM_USER');
      setName('');
      setEmail('');
      setPhone('');
      setSelectedRole('GYM_ADMIN');
      setPassword('');
    }
  }, [userToEdit, open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !phone.trim()) return;

    if (userType === 'GYM_USER' && (!selectedGymId || !selectedRole)) {
      message.error('Please select a Gym and Gym Role');
      return;
    }

    try {
      setIsSubmitting(true);

      if (userToEdit) {
        // Update User directly via API
        const res = await usersApi.update(userToEdit.id, {
          userType,
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          gymId: userType === 'GYM_USER' ? selectedGymId : undefined,
          role: userType === 'GYM_USER' ? selectedRole : undefined,
          membershipGymId: userType === 'GYM_USER' ? userToEdit.gymId || undefined : undefined,
        });

        if (res.status) {
          message.success(res.message || 'User account updated successfully');
          onSuccess?.();
          onClose();
        }
      } else {
        // Create User directly via API
        let res;
        if (userType === 'SUPER_ADMIN') {
          res = await usersApi.create({
            userType: 'SUPER_ADMIN',
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            password: password.trim() || undefined,
          });
        } else {
          res = await usersApi.create({
            userType: 'GYM_USER',
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            gymId: selectedGymId,
            role: selectedRole,
            password: password.trim() || undefined,
          });
        }

        if (res.status) {
          const d = (res.data || {}) as any;
          message.success(res.message || 'User account created successfully');
          onSuccess?.();
          setCreated({
            name: name.trim(),
            email: email.trim().toLowerCase(),
            generatedPassword: d.generatedPassword ?? null,
            usedCustomPassword: !!password.trim(),
            linkedToExistingAccount: !!d.linkedToExistingAccount,
            isSuperAdmin: userType === 'SUPER_ADMIN',
          });
        }
      }
    } catch (error: any) {
      message.error(error.response?.data?.message || error.message || 'Operation failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const isEdit = Boolean(userToEdit);

  const label = 'block mb-1 text-[12.5px] font-medium text-gyment-text';
  const field =
    'w-full h-10 px-3.5 rounded-xl border border-primary/15 dark:border-white/10 bg-white/70 dark:bg-white/[0.04] backdrop-blur-sm text-[16px] sm:text-[14px] text-gyment-text placeholder:text-gyment-muted/70 outline-none transition-[border-color,box-shadow] focus:border-primary focus:shadow-[0_0_0_3px_rgba(47,174,104,0.12)]';

  const Segmented = <T extends string>({
    value,
    onChange,
    options,
    id,
    disabled,
  }: {
    value: T;
    onChange: (v: T) => void;
    options: { value: T; label: string }[];
    id: string;
    disabled?: boolean;
  }) => (
    <div className={`grid p-1 rounded-xl bg-primary-light/60 dark:bg-primary/10 border border-primary/15 ${disabled ? 'opacity-60' : ''}`} style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <button
            key={o.value}
            type="button"
            disabled={disabled}
            onClick={() => onChange(o.value)}
            className={`relative h-8 rounded-lg text-[13px] font-medium transition-colors ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'} ${
              active ? 'text-white font-semibold' : 'text-primary-dark/80 hover:text-primary-dark'
            }`}
          >
            {active && (
              <motion.span
                layoutId={id}
                transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                className="absolute inset-0 rounded-lg bg-primary bg-[linear-gradient(135deg,#35c477_0%,#2fae68_50%,#1f8954_100%)]"
              />
            )}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width={640}
      centered
      closable={false}
      destroyOnHidden
      styles={{
        container: { padding: 0, borderRadius: 18, overflow: 'hidden' },
        body: { padding: 0 },
        mask: { backdropFilter: 'blur(8px)', WebkitBackdropFilter: 'blur(8px)', background: 'rgba(10, 20, 15, 0.35)' },
      }}
    >
      {/* Soft brand gradient behind the whole modal */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-40 bg-[linear-gradient(180deg,rgba(47,174,104,0.16)_0%,rgba(47,174,104,0.05)_55%,transparent_100%)]" />
        <div
          className="app-orb app-orb-1 w-[360px] h-[360px] -top-[170px] -right-[110px]"
          style={{ backgroundImage: 'radial-gradient(circle, rgba(47,174,104,0.30) 0%, transparent 65%)' }}
        />
        <div
          className="app-orb app-orb-3 w-[320px] h-[320px] -bottom-[170px] -left-[120px]"
          style={{ backgroundImage: 'radial-gradient(circle, rgba(74,222,128,0.20) 0%, transparent 65%)' }}
        />
      </div>

      {/* Header */}
      <div className="relative flex items-start justify-between gap-4 px-6 pt-5 pb-4 border-b border-primary/15">
        <div className="min-w-0">
          <h2 className="m-0 text-[17px] font-semibold tracking-[-0.01em] text-gyment-text">
            {created ? 'User created' : isEdit ? 'Edit user' : 'Add user'}
          </h2>
          <p className="m-0 mt-0.5 text-[13px] text-gyment-muted truncate">
            {created
              ? 'Share these sign-in details with the user.'
              : isEdit
              ? userToEdit?.email
              : 'Create a login for gym staff or a platform admin.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1.5 w-8 h-8 shrink-0 rounded-lg flex items-center justify-center text-gyment-muted hover:text-gyment-text hover:bg-gyment-bg dark:hover:bg-white/[0.06] cursor-pointer transition-colors"
        >
          <X className="w-[18px] h-[18px]" />
        </button>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        {created ? (
          <motion.div
            className="relative"
            key="created"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            <div className="px-6 py-5 space-y-4">
              <p className="m-0 text-[13.5px] text-gyment-text mb-5">
                {created.linkedToExistingAccount
                  ? 'This email already had a GYMENT login, so the gym was added to that account. They keep their existing password.'
                  : created.generatedPassword
                  ? "A password was generated for this account. Copy it now — it won't be shown again."
                  : `The account uses the password you entered. Share it with ${created.name} securely.`}
              </p>

              <div className="rounded-xl border border-gyment-border dark:border-white/10 divide-y divide-gyment-border dark:divide-white/10">
                {[
                  { label: 'Email', value: created.email, field: 'email' as const },
                  ...(created.generatedPassword
                    ? [{ label: 'Password', value: created.generatedPassword, field: 'password' as const }]
                    : []),
                  { label: 'Sign in at', value: created.isSuperAdmin ? '/super-admin/login' : '/login', field: null },
                ].map((row) => (
                  <div key={row.label} className="flex items-center gap-3 px-4 h-12">
                    <span className="w-20 shrink-0 text-[12.5px] text-gyment-muted">{row.label}</span>
                    <span className={`min-w-0 flex-1 truncate text-[14px] text-gyment-text ${row.field === 'password' ? 'font-mono' : ''}`}>
                      {row.value}
                    </span>
                    {row.field && (
                      <button
                        type="button"
                        onClick={() => copy(row.value, row.field!)}
                        className="shrink-0 inline-flex items-center gap-1 text-[12.5px] font-medium text-primary-dark hover:underline cursor-pointer"
                      >
                        {copied === row.field ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copied === row.field ? 'Copied' : 'Copy'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
            <div className="flex justify-end px-6 py-4 border-t border-primary/15 bg-white/50 dark:bg-white/[0.02] backdrop-blur-sm">
              <button type="button" onClick={onClose} className="h-10 px-5 rounded-full bg-primary hover:bg-primary-dark text-white text-[14px] font-medium cursor-pointer transition-colors">
                Done
              </button>
            </div>
          </motion.div>
        ) : (
          <motion.form
            key="form"
            className="relative"
            onSubmit={handleSubmit}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: EASE }}
          >
            <div className="px-6 py-5 space-y-3.5 max-h-[calc(100dvh-180px)] overflow-y-auto">
              <div>
                <span className={label}>Account type</span>
                <Segmented
                  id="add-user-type"
                  value={userType}
                  onChange={setUserType}
                  disabled={isEdit}
                  options={[
                    { value: 'GYM_USER', label: 'Gym staff' },
                    { value: 'SUPER_ADMIN', label: 'Super admin' },
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3.5">
                <div>
                  <label htmlFor="au-name" className={label}>Full name</label>
                  <input id="au-name" className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Rahul Sharma" required autoComplete="off" autoFocus />
                </div>
                <div>
                  <label htmlFor="au-phone" className={label}>Phone</label>
                  <input id="au-phone" type="tel" inputMode="tel" className={field} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="98765 43210" required autoComplete="off" />
                </div>
                <div className={isEdit ? 'sm:col-span-2' : ''}>
                  <label htmlFor="au-email" className={label}>Email <span className="font-normal text-gyment-muted">· used to sign in</span></label>
                  <input id="au-email" type="email" className={field} value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gym.com" required autoComplete="off" />
                </div>
                {!isEdit && (
                  <div>
                    <label htmlFor="au-password" className={label}>Password <span className="font-normal text-gyment-muted">· optional</span></label>
                    <input id="au-password" type="password" className={field} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Leave empty to auto-generate" autoComplete="new-password" />
                  </div>
                )}
              </div>

              <AnimatePresence initial={false}>
                {userType === 'GYM_USER' && (
                  <motion.div
                    key="gym-fields"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.25, ease: EASE }}
                    className="overflow-hidden"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-3.5 pt-0.5">
                      <div>
                        <span className={label}>Gym</span>
                        <Select
                          showSearch
                          placeholder="Select a gym"
                          optionFilterProp="label"
                          loading={isGymsLoading}
                          value={selectedGymId || undefined}
                          onChange={(val) => setSelectedGymId(val)}
                          className="modal-field-select modal-field-tint w-full"
                          options={gymList.map((g) => ({ value: g.id, label: g.name }))}
                        />
                      </div>
                      <div>
                        <span className={label}>Role</span>
                        <Segmented
                          id="add-user-role"
                          value={selectedRole}
                          onChange={setSelectedRole}
                          options={ROLE_OPTIONS.map((r) => ({ value: r.value, label: r.label }))}
                        />
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 px-6 py-4 border-t border-primary/15 bg-white/50 dark:bg-white/[0.02] backdrop-blur-sm">
              <button type="button" onClick={onClose} className="h-10 px-4 rounded-full text-[14px] font-medium text-gyment-text hover:bg-gyment-bg dark:hover:bg-white/[0.06] cursor-pointer transition-colors">
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-10 px-5 rounded-full bg-primary hover:bg-primary-dark text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting && <span className="w-4 h-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />}
                {isSubmitting ? 'Saving…' : isEdit ? 'Save changes' : 'Create user'}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>
    </Modal>
  );
};
