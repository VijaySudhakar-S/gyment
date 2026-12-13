'use client';

import React, { useEffect, useState } from 'react';
import { App } from 'antd';
import { motion } from 'framer-motion';
import { Check, Copy, Smartphone } from 'lucide-react';
import { WhatsAppIcon } from '@/components/shared/WhatsAppIcon';
import { useGymAdmin } from '@/context/GymAdminContext';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { memberAppApi } from '@/lib/api/gymadmin/workouts.api';
import { waTo } from '@/lib/share/workoutMessages';
import type { MemberAppStatus } from '@/types/memberApp';

const ago = (iso: string | null) => {
  if (!iso) return '';
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

const LABEL: Record<MemberAppStatus['state'], { text: string; dot: string }> = {
  active: { text: 'Using the app', dot: 'bg-[#2fae68]' },
  invited: { text: 'Link sent — not opened yet', dot: 'bg-amber-400' },
  not_invited: { text: 'Not set up', dot: 'bg-gyment-text/25' },
  off: { text: 'App access is off', dot: 'bg-red-400' },
};

/** Member profile → Member app: status, send the one-tap WhatsApp link, turn access on/off. */
export function MemberAppCard({ memberId, member }: { memberId: string; member: { name: string; phone: string } }) {
  const { message, modal } = App.useApp();
  const { hasFeature, gymName } = useGymAdmin();
  const role = tokenStorage.getUser<{ role?: string }>()?.role;
  const [st, setSt] = useState<MemberAppStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const enabled = hasFeature('member_app') && role !== 'TRAINER';

  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    memberAppApi.status(memberId).then((r) => alive && r.data && setSt(r.data)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [memberId, enabled]);

  if (!enabled) return null;
  const first = member.name.split(' ')[0];

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      message.success('Link copied — paste it anywhere');
    } catch {
      message.info(text);
    }
  };

  /** Make a fresh one-time link, then either open WhatsApp or copy it. */
  const send = async (via: 'whatsapp' | 'copy') => {
    // open the WhatsApp tab first (browsers block pop-ups opened after an await)
    const tab = via === 'whatsapp' ? window.open('', '_blank') : null;
    setBusy(true);
    try {
      const r = await memberAppApi.invite(memberId);
      if (!r.data) throw new Error(r.message);
      const url = `${window.location.origin}/m/${r.data.invite.token}`;
      setLink(url);
      setSt(r.data.status);
      const text = `Hi ${first}! ${gymName || 'Your gym'} is on the Gyment app — see your membership, workouts and check-ins.\n\nTap to set your PIN (works for 7 days):\n${url}`;
      if (via === 'copy') await copy(url);
      else if (tab) tab.location.href = waTo(member.phone, text);
      else window.location.href = waTo(member.phone, text);
    } catch (e) {
      tab?.close();
      message.error((e as Error).message || 'Could not create the link');
    } finally {
      setBusy(false);
    }
  };

  const toggle = (on: boolean) =>
    modal.confirm({
      title: on ? `Turn on app access for ${first}?` : `Turn off app access for ${first}?`,
      content: on ? 'Then send them the app link so they can set a PIN.' : 'They are signed out of the app for this gym. Their PIN for this gym is removed.',
      okText: on ? 'Turn on' : 'Turn off',
      okType: on ? 'primary' : 'danger',
      centered: true,
      onOk: async () => {
        try {
          const r = await memberAppApi.setAccess(memberId, on);
          if (r.data) setSt(r.data);
          setLink(null);
          message.success(on ? 'App access turned on' : 'App access turned off');
        } catch (e) {
          message.error((e as Error).message || 'Could not update app access');
        }
      },
    });

  const label = st ? LABEL[st.state] : null;
  const sub =
    st?.state === 'active'
      ? `Joined ${ago(st.joinedAt)}${st.lastSeenAt ? ` · last opened ${ago(st.lastSeenAt)}` : ''}`
      : st?.state === 'invited'
        ? `Sent ${ago(st.invitedAt)}. Links work for 7 days.`
        : st?.state === 'off'
          ? 'Turn it on, then send a new link.'
          : `Send ${first} a link on WhatsApp — one tap to set a PIN. No code to type.`;

  return (
    <section className="g-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="w-10 h-10 shrink-0 rounded-xl app-sidebar-surface text-white flex items-center justify-center">
          <Smartphone className="w-[18px] h-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Member app</h3>
          {label ? (
            <motion.p key={st!.state} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="m-0 mt-0.5 flex items-center gap-1.5 text-[13px] font-medium text-gyment-text">
              <span className={`w-2 h-2 rounded-full ${label.dot}`} /> {label.text}
            </motion.p>
          ) : (
            <span className="mt-1.5 block h-3.5 w-32 rounded bg-gyment-text/[0.06] animate-pulse" />
          )}
          <p className="m-0 mt-0.5 text-[12.5px] text-gyment-muted">{st ? sub : ''}</p>
        </div>
      </div>

      {link && (
        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="overflow-hidden">
          <div className="mt-4 flex items-center gap-2 rounded-xl bg-[#2fae68]/[0.07] px-3 py-2">
            <span className="flex-1 min-w-0 truncate text-[12.5px] text-gyment-muted">{link}</span>
            <button
              type="button"
              onClick={() => copy(link)}
              className="shrink-0 inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#1f8954] cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />} {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
        </motion.div>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        {st?.state !== 'off' ? (
          <button type="button" onClick={() => send('whatsapp')} disabled={busy || !st} className="h-10 px-4 rounded-full bg-[#25D366] hover:bg-[#1ebe5b] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60">
            <WhatsAppIcon className="w-4 h-4" color="#ffffff" />
            {busy ? 'Creating link…' : st?.state === 'active' ? 'Send a new link (forgot PIN)' : st?.state === 'invited' ? 'Send the link again' : 'Send app link'}
          </button>
        ) : null}
        {st?.state !== 'off' && (
          <button type="button" onClick={() => send('copy')} disabled={busy || !st} className="h-10 px-4 rounded-full bg-gyment-text/[0.05] hover:bg-gyment-text/[0.09] text-gyment-text text-[13.5px] font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60">
            {copied ? <Check className="w-4 h-4 text-[#1f8954]" /> : <Copy className="w-4 h-4" />} {copied ? 'Copied' : 'Copy link'}
          </button>
        )}
        {st?.state === 'off' && (
          <button type="button" onClick={() => toggle(true)} className="h-10 px-4 rounded-full bg-primary hover:bg-primary-dark text-white text-[13.5px] font-semibold cursor-pointer">Turn on app access</button>
        )}
        {st && st.state !== 'off' && st.state !== 'not_invited' && (
          <button type="button" onClick={() => toggle(false)} className="h-10 px-4 rounded-full text-[13.5px] font-semibold text-danger hover:bg-red-500/10 cursor-pointer">Turn off access</button>
        )}
      </div>
    </section>
  );
}
