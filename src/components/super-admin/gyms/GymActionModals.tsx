'use client';

import React, { useState } from 'react';
import { App } from 'antd';
import { Ban, Power, Trash2 } from 'lucide-react';
import { gymsApi, type GymData } from '@/lib/api/superadmin/gyms.api';
import { ModalShell, modalCancelBtn, modalField, modalPrimaryBtn } from '@/components/shared/ModalShell';

const dangerBtn = `${modalPrimaryBtn} !bg-danger hover:!bg-danger/90`;

/** Suspend or re-activate a gym. If it has no live subscription, the caller is asked to renew instead. */
export function ToggleGymModal({
  gym,
  onClose,
  onDone,
  onNeedsRenew,
}: {
  gym: GymData | null;
  onClose: () => void;
  onDone: () => void;
  onNeedsRenew?: (gym: GymData) => void;
}) {
  const { message } = App.useApp();
  const [busy, setBusy] = useState(false);
  const activating = !!gym && (gym.status === 'SUSPENDED' || gym.status === 'INACTIVE');

  const go = async () => {
    if (!gym) return;
    try {
      setBusy(true);
      await gymsApi.toggleStatus(gym.id, activating ? 'ACTIVE' : 'SUSPENDED');
      message.success(activating ? `${gym.name} is active again` : `${gym.name} suspended`);
      onClose();
      onDone();
    } catch (e: any) {
      const msg: string = e?.message || 'Failed to update status';
      if (/renew/i.test(msg) && onNeedsRenew) {
        onClose();
        message.info(msg);
        onNeedsRenew(gym);
      } else message.error(msg);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={!!gym}
      onClose={onClose}
      width={460}
      title={activating ? `Activate ${gym?.name}?` : `Suspend ${gym?.name}?`}
      subtitle={gym?.code}
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn} disabled={busy}>Cancel</button>
          <button type="button" onClick={go} disabled={busy} className={activating ? modalPrimaryBtn : dangerBtn}>
            {activating ? <Power className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
            {busy ? 'Saving…' : activating ? 'Activate gym' : 'Suspend gym'}
          </button>
        </>
      }
    >
      <p className="m-0 text-[13.5px] text-gyment-text leading-relaxed">
        {activating
          ? 'The owner and staff can sign in again. If the subscription has run out, you’ll be asked to renew instead.'
          : 'The owner and staff are signed out and can’t log in. Members can’t check in. All data and billing history are kept — you can activate the gym again any time.'}
      </p>
    </ModalShell>
  );
}

/** Permanently delete a gym — the gym code must be typed to confirm. */
export function DeleteGymModal({ gym, onClose, onDeleted }: { gym: GymData | null; onClose: () => void; onDeleted: () => void }) {
  const { message } = App.useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const [lastId, setLastId] = useState<string | null>(null);
  if ((gym?.id ?? null) !== lastId) {
    setLastId(gym?.id ?? null);
    setText('');
  }

  const ok = !!gym && text.trim().toUpperCase() === gym.code.toUpperCase();

  const go = async () => {
    if (!gym || !ok) return;
    try {
      setBusy(true);
      await gymsApi.delete(gym.id);
      message.success(`${gym.name} deleted`);
      onClose();
      onDeleted();
    } catch (e: any) {
      message.error(e?.message || 'Failed to delete gym');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      open={!!gym}
      onClose={onClose}
      width={480}
      title={`Delete ${gym?.name}?`}
      subtitle="This can’t be undone."
      footer={
        <>
          <button type="button" onClick={onClose} className={modalCancelBtn} disabled={busy}>Keep gym</button>
          <button type="button" onClick={go} disabled={busy || !ok} className={dangerBtn}>
            <Trash2 className="w-4 h-4" />
            {busy ? 'Deleting…' : 'Delete permanently'}
          </button>
        </>
      }
    >
      <div className="space-y-3.5">
        <ul className="m-0 pl-4 space-y-1 text-[13.5px] text-gyment-text leading-relaxed">
          <li>The gym’s database — members, attendance, payments, workouts — is dropped.</li>
          <li>Its subscription records are removed, and staff logins that belong only to this gym.</li>
          <li>Gyms that have paid you can’t be deleted; suspend them instead.</li>
        </ul>
        <div>
          <label htmlFor="del-code" className="block mb-1 text-[12.5px] font-medium text-gyment-text">
            Type <span className="font-mono font-semibold">{gym?.code}</span> to confirm
          </label>
          <input
            id="del-code"
            autoComplete="off"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && go()}
            className={modalField}
            placeholder={gym?.code}
          />
        </div>
      </div>
    </ModalShell>
  );
}
