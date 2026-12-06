'use client';

import React, { useRef, useState } from 'react';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { Camera, Clock, IndianRupee, Loader2, Lock, MapPin, Phone } from 'lucide-react';
import { setCachedLogo } from '@/lib/gymadmin/logoCache';
import { useApi } from '@/hooks/useApi';
import { useGymAdmin } from '@/context/GymAdminContext';
import { gymSettingsApi } from '@/lib/api/gymadmin/gymSettings.api';
import type { GymProfileData } from '@/types/gymSettings';

const t12 = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${((h + 11) % 12) + 1}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Shrink any picked image to a 256px square WebP so it stays small in the database. */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const size = 256;
      const c = document.createElement('canvas');
      c.width = c.height = size;
      const ctx = c.getContext('2d')!;
      const s = Math.min(size / img.width, size / img.height);
      const w = img.width * s, h = img.height * s;
      ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      URL.revokeObjectURL(img.src);
      resolve(c.toDataURL('image/webp', 0.85));
    };
    img.onerror = () => reject(new Error('Could not read this image.'));
    img.src = URL.createObjectURL(file);
  });
}

/** Live preview of how the gym looks to members, with the logo picker (Pro). Updates as the owner types. */
export function GymHero({ v, canEdit }: { v: GymProfileData; canEdit: boolean }) {
  const { message } = App.useApp();
  const { hasFeature, openCompareModal } = useGymAdmin();
  const pro = hasFeature('custom_branding');
  const brand = useApi(() => gymSettingsApi.branding(), []);
  const [logo, setLogo] = useState<string | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const shown = logo !== undefined ? logo : brand.data?.logo ?? null;
  const initials = v.gymName.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || 'G';

  const [now] = useState(() => new Date());
  const mins = now.getHours() * 60 + now.getMinutes();
  const toM = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const open = toM(v.openTime) <= mins && mins < toM(v.closeTime);

  const pick = async (f?: File) => {
    if (!f) return;
    if (!/^image\//.test(f.type)) return message.error('Pick an image file.');
    setBusy(true);
    try {
      const data = await shrink(f);
      await gymSettingsApi.saveBranding({ logo: data, accent: brand.data?.accent ?? '#1f8954' });
      setLogo(data);
      setCachedLogo(data);
      message.success('Logo updated');
    } catch (e) {
      message.error((e as Error).message || 'Could not save the logo');
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  };

  const chip = 'inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-white/15 text-[12.5px] text-white backdrop-blur-sm';
  return (
    <section className="relative overflow-hidden rounded-2xl text-white bg-[linear-gradient(135deg,#1f8954_0%,#2fae68_55%,#7fd3a1_100%)] dark:bg-[linear-gradient(135deg,#123d28_0%,#17573a_55%,#1f6e48_100%)] dark:border dark:border-white/[0.06] shadow-[0_10px_30px_-12px_rgba(31,137,84,0.55)]">
      <span aria-hidden className="absolute -right-16 -top-20 w-64 h-64 rounded-full bg-white/10" />
      <span aria-hidden className="absolute right-24 -bottom-24 w-48 h-48 rounded-full bg-white/[0.07]" />
      <div className="relative p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <div className="relative shrink-0 w-fit">
          <motion.div key={shown ?? initials} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="w-[84px] h-[84px] rounded-2xl bg-white shadow-lg flex items-center justify-center overflow-hidden">
            {shown ? <img src={shown} alt="Gym logo" className="w-full h-full object-contain" /> : <span className="text-[28px] font-bold text-[#1f8954]">{initials}</span>}
          </motion.div>
          {canEdit && (
            <button
              type="button"
              aria-label={pro ? 'Change logo' : 'Logo needs the Pro plan'}
              onClick={() => (pro ? file.current?.click() : openCompareModal())}
              className="absolute -right-2 -bottom-2 w-8 h-8 rounded-full bg-white text-[#1f8954] shadow-md flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
            >
              {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : pro ? <Camera className="w-4 h-4" /> : <Lock className="w-3.5 h-3.5" />}
            </button>
          )}
          <input ref={file} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="m-0 text-[22px] sm:text-[24px] font-semibold leading-tight truncate">{v.gymName || 'Your gym name'}</h2>
            <span className={`h-6 px-2.5 rounded-full inline-flex items-center gap-1.5 text-[12px] font-semibold ${open ? 'bg-white text-[#1f8954]' : 'bg-black/20 text-white'}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${open ? 'bg-[#2fae68] animate-pulse' : 'bg-white/70'}`} />
              {open ? 'Open now' : 'Closed now'}
            </span>
          </div>
          <p className="m-0 mt-0.5 text-[13px] text-white/80">Owned by {v.ownerName || '—'} · this is how members see your gym</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className={chip}><Clock className="w-3.5 h-3.5" /> {t12(v.openTime)} – {t12(v.closeTime)}</span>
            {v.phone && <span className={chip}><Phone className="w-3.5 h-3.5" /> {v.phone}</span>}
            {v.address && <span className={`${chip} max-w-full`}><MapPin className="w-3.5 h-3.5 shrink-0" /> <span className="truncate">{v.address}</span></span>}
            {v.upiId ? <span className={chip}><IndianRupee className="w-3.5 h-3.5" /> {v.upiId}</span> : canEdit && <span className={`${chip} bg-black/15`}>Add your UPI ID below</span>}
          </div>
        </div>
      </div>
    </section>
  );
}
