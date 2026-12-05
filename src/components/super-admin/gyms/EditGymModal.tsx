'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { Building2, Info, UserRound } from 'lucide-react';
import { gymsApi, type GymData, type UpdateGymRequest } from '@/lib/api/superadmin/gyms.api';
import { ModalShell, modalField, modalFieldError, modalLabel, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import type { EditGymModalProps, EditGymForm } from '@/types/modals';


const fromGym = (g: GymData | null): EditGymForm => ({
  name: g?.name ?? '',
  location: g?.location ?? '',
  address: g?.address ?? '',
  city: g?.city ?? '',
  state: g?.state ?? '',
  pincode: g?.pincode ?? '',
  ownerName: g?.ownerName ?? g?.primaryAdmin?.name ?? '',
  contactPhone: g?.contactPhone ?? g?.ownerPhone ?? '',
  contactEmail: g?.contactEmail ?? '',
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phone10 = (v: string) => {
  let d = v.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  return /^[6-9]\d{9}$/.test(d) ? d : null;
};

function Section({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-gyment-muted">
        <Icon className="w-3.5 h-3.5" /> {title}
      </div>
      {children}
    </section>
  );
}

/** Edit a gym's name, address and owner contact. Status is changed with Suspend / Activate, not here. */
export const EditGymModal: React.FC<EditGymModalProps> = ({ open, onClose, gym, onSuccess }) => {
  const { message } = App.useApp();
  const [f, setF] = useState<EditGymForm>(fromGym(gym));
  const [errors, setErrors] = useState<Partial<Record<keyof EditGymForm, string>>>({});
  const [saving, setSaving] = useState(false);

  // Reload the form each time the modal opens
  const [wasOpen, setWasOpen] = useState(false);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setF(fromGym(gym));
      setErrors({});
    }
  }

  const initial = fromGym(gym);
  const changed = (Object.keys(f) as (keyof EditGymForm)[]).filter((k) => f[k].trim() !== (initial[k] ?? '').trim());

  const set = (k: keyof EditGymForm, v: string) => {
    setF((x) => ({ ...x, [k]: v }));
    setErrors((e) => ({ ...e, [k]: undefined }));
  };

  const validate = () => {
    const e: Partial<Record<keyof EditGymForm, string>> = {};
    if (f.name.trim().length < 2) e.name = 'Enter the gym name';
    if (f.ownerName.trim().length < 2) e.ownerName = 'Enter the owner’s name';
    if (f.contactPhone.trim() && !phone10(f.contactPhone)) e.contactPhone = 'Enter a 10-digit mobile number';
    if (f.contactEmail.trim() && !EMAIL_RE.test(f.contactEmail.trim())) e.contactEmail = 'Enter a valid email';
    if (f.pincode && !/^\d{6}$/.test(f.pincode)) e.pincode = '6 digits';
    return e;
  };

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!gym) return;
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    if (changed.length === 0) {
      onClose();
      return;
    }
    // Send only what changed
    const payload: UpdateGymRequest = {};
    for (const k of changed) {
      const v = f[k].trim();
      if (k === 'contactPhone') {
        payload.contactPhone = v ? phone10(v) : null;
        payload.ownerPhone = v ? phone10(v) : null;
      } else if (k === 'name' || k === 'location') payload[k] = v;
      else (payload as Record<string, string | null>)[k] = v || null;
    }
    try {
      setSaving(true);
      const res = await gymsApi.update(gym.id, payload);
      if (res.status) {
        message.success('Gym details saved');
        onSuccess?.();
        onClose();
      }
    } catch (err: any) {
      const msg: string = err?.message || 'Failed to save';
      if (/mobile/i.test(msg)) setErrors({ contactPhone: msg });
      else if (/email/i.test(msg)) setErrors({ contactEmail: msg });
      else if (/PIN/i.test(msg)) setErrors({ pincode: msg });
      else message.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const field = (k: keyof EditGymForm) => `${modalField} ${errors[k] ? modalFieldError : ''}`;
  const err = (k: keyof EditGymForm) => errors[k] && <p className="m-0 mt-1 text-[12px] text-danger">{errors[k]}</p>;

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      width={620}
      title="Edit gym"
      subtitle={gym ? `${gym.name} · ${gym.code}` : undefined}
      footer={
        <>
          <span className="hidden sm:block mr-auto text-[12px] text-gyment-muted">
            {changed.length ? `${changed.length} change${changed.length === 1 ? '' : 's'}` : 'No changes yet'}
          </span>
          <button type="button" onClick={onClose} className={modalCancelBtn} disabled={saving}>Cancel</button>
          <button type="submit" form="edit-gym-form" className={modalPrimaryBtn} disabled={saving || changed.length === 0}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </>
      }
    >
      <form id="edit-gym-form" onSubmit={save} className="space-y-5" noValidate>
        <Section icon={Building2} title="Gym">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="eg-name" className={modalLabel}>Gym name</label>
              <input id="eg-name" value={f.name} maxLength={120} onChange={(e) => set('name', e.target.value)} className={field('name')} />
              {err('name')}
            </div>
            <div>
              <label htmlFor="eg-loc" className={modalLabel}>Area / branch</label>
              <input id="eg-loc" value={f.location} maxLength={120} onChange={(e) => set('location', e.target.value)} className={field('location')} placeholder="e.g. Anna Nagar" />
            </div>
            <div>
              <label htmlFor="eg-city" className={modalLabel}>City</label>
              <input id="eg-city" value={f.city} maxLength={80} onChange={(e) => set('city', e.target.value)} className={field('city')} placeholder="e.g. Chennai" />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="eg-addr" className={modalLabel}>Street address <span className="font-normal text-gyment-muted">(optional)</span></label>
              <input id="eg-addr" value={f.address} maxLength={300} onChange={(e) => set('address', e.target.value)} className={field('address')} placeholder="Door no., street, landmark" />
            </div>
            <div>
              <label htmlFor="eg-state" className={modalLabel}>State</label>
              <input id="eg-state" value={f.state} maxLength={80} onChange={(e) => set('state', e.target.value)} className={field('state')} placeholder="e.g. Tamil Nadu" />
            </div>
            <div>
              <label htmlFor="eg-pin" className={modalLabel}>PIN code</label>
              <input id="eg-pin" inputMode="numeric" value={f.pincode} maxLength={6} onChange={(e) => set('pincode', e.target.value.replace(/\D/g, ''))} className={field('pincode')} placeholder="600040" />
              {err('pincode')}
            </div>
          </div>
        </Section>

        <Section icon={UserRound} title="Owner contact">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label htmlFor="eg-owner" className={modalLabel}>Owner’s name</label>
              <input id="eg-owner" value={f.ownerName} maxLength={100} onChange={(e) => set('ownerName', e.target.value)} className={field('ownerName')} />
              {err('ownerName')}
            </div>
            <div>
              <label htmlFor="eg-phone" className={modalLabel}>Mobile</label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] text-gyment-muted">+91</span>
                <input id="eg-phone" inputMode="tel" value={f.contactPhone} maxLength={14} onChange={(e) => set('contactPhone', e.target.value.replace(/[^\d+\s-]/g, ''))} className={`${field('contactPhone')} pl-12`} />
              </div>
              {err('contactPhone')}
            </div>
            <div>
              <label htmlFor="eg-email" className={modalLabel}>Contact email</label>
              <input id="eg-email" type="email" value={f.contactEmail} maxLength={160} onChange={(e) => set('contactEmail', e.target.value)} className={field('contactEmail')} />
              {err('contactEmail')}
            </div>
          </div>
          <div className="flex gap-2 rounded-xl bg-primary-light/40 dark:bg-primary/10 px-3 py-2.5 text-[12px] text-gyment-muted">
            <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>These are contact details shown for the gym. The owner’s login email and password are managed on the Users page.</span>
          </div>
        </Section>
      </form>
    </ModalShell>
  );
};
