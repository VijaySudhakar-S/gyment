'use client';

import React, { useEffect, useState } from 'react';
import { Download, Dumbbell } from 'lucide-react';
import { trainerApi } from '@/lib/api/trainer/trainer.api';
import { useInstallApp } from '@/hooks/useInstallApp';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Building2, KeyRound, LogOut, Moon, Sun } from 'lucide-react';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { useTheme } from '@/context/ThemeContext';
import { useGymAdmin } from '@/context/GymAdminContext';

interface GymAdminProfileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  className?: string;
}

const ROLE: Record<string, string> = { GYM_ADMIN: 'Owner', RECEPTIONIST: 'Front desk', TRAINER: 'Trainer' };

/** Compact account menu (sidebar footer and top bar). Opens with a short fade + rise from its anchor. */
export const GymAdminProfileMenu: React.FC<GymAdminProfileMenuProps> = ({ isOpen, onClose, className }) => {
  const router = useRouter();
  const { isDark, toggleTheme } = useTheme();
  const app = useInstallApp();
  const { gymName, planName } = useGymAdmin();
  const user = typeof window !== 'undefined' ? tokenStorage.getUser() : null;
  const fromBottom = !!className; // sidebar footer opens upward
  const role = ROLE[String(user?.role)] ?? '';
  // admins who also coach get a shortcut to the trainer app (same login)
  const [coach, setCoach] = useState(false);
  useEffect(() => {
    if (!isOpen || user?.role !== 'GYM_ADMIN') return;
    let alive = true;
    trainerApi.me().then(() => alive && setCoach(true)).catch(() => alive && setCoach(false));
    return () => {
      alive = false;
    };
  }, [isOpen, user?.role]);

  const logout = () => {
    onClose();
    tokenStorage.clearSession();
    router.replace('/login');
  };

  const item = 'flex items-center gap-2.5 w-full h-9 px-2.5 rounded-lg text-[13px] font-medium text-gyment-text hover:bg-gyment-text/[0.05] transition-colors text-left cursor-pointer';

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          role="menu"
          initial={{ opacity: 0, y: fromBottom ? 8 : -8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: fromBottom ? 6 : -6, scale: 0.98 }}
          transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          style={{ transformOrigin: fromBottom ? 'bottom left' : 'top right' }}
          className={`${className ? `${className} !right-auto` : 'absolute top-13 right-0'} !w-[240px] bg-white dark:bg-[#18201b] border border-gyment-text/[0.08] rounded-xl shadow-[0_18px_40px_-14px_rgba(20,48,31,0.35)] z-60 p-1.5`}
        >
          <div className="px-2.5 pt-1.5 pb-2">
            <div className="text-[13.5px] font-semibold text-gyment-text truncate">{user?.name || 'Gym admin'}</div>
            <div className="text-[12px] text-gyment-muted truncate">{user?.email || ''}</div>
            <div className="mt-1.5 text-[11.5px] text-gyment-muted truncate">
              {[role, gymName, user?.role === 'GYM_ADMIN' ? planName : ''].filter(Boolean).join(' · ')}
            </div>
          </div>
          <div className="my-1 border-t border-gyment-text/[0.07]" />
          {coach && (
            <button type="button" role="menuitem" onClick={() => { onClose(); router.push('/trainer'); }} className={item}>
              <Dumbbell className="w-4 h-4 text-gyment-muted" /> Open trainer app
            </button>
          )}
          {user?.role === 'GYM_ADMIN' && (
            <Link href="/settings?tab=gym" onClick={onClose} className={`${item} !text-gyment-text`} role="menuitem">
              <Building2 className="w-4 h-4 text-gyment-muted" /> Gym profile
            </Link>
          )}
          <Link href="/settings?tab=account" onClick={onClose} className={`${item} !text-gyment-text`} role="menuitem">
            <KeyRound className="w-4 h-4 text-gyment-muted" /> Account & password
          </Link>
          <button type="button" onClick={toggleTheme} className={item} role="menuitemcheckbox" aria-checked={isDark}>
            {isDark ? <Sun className="w-4 h-4 text-gyment-muted" /> : <Moon className="w-4 h-4 text-gyment-muted" />}
            <span className="flex-1">Dark mode</span>
            <span className={`w-8 h-[18px] rounded-full p-0.5 transition-colors ${isDark ? 'bg-[#2fae68]' : 'bg-gyment-text/15'}`}>
              <span className={`block w-3.5 h-3.5 rounded-full bg-white shadow transition-transform ${isDark ? 'translate-x-3.5' : ''}`} />
            </span>
          </button>
          {app.canPrompt && !app.installed && (
            <button type="button" onClick={() => { app.install(); onClose(); }} className={`${item} !text-[#1f8954]`} role="menuitem">
              <Download className="w-4 h-4" /> Install GYMENT app
            </button>
          )}
          <div className="my-1 border-t border-gyment-text/[0.07]" />
          <button type="button" onClick={logout} className={`${item} !text-danger hover:!bg-red-50 dark:hover:!bg-red-500/10`} role="menuitem">
            <LogOut className="w-4 h-4" /> Log out
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
