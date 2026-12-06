'use client';

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { ModalShell, modalCancelBtn, modalPrimaryBtn } from '@/components/shared/ModalShell';
import type { ConfirmDialogProps } from '@/types/listUi';

const dangerBtn = 'h-10 px-5 rounded-full bg-danger hover:opacity-90 text-white text-[14px] font-medium inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60';

/** Small yes/no dialog with a busy state. */
export function ConfirmDialog({ open, title, body, confirmLabel, danger, onClose, onConfirm }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    try {
      setBusy(true);
      await onConfirm();
      onClose();
    } catch {
      /* caller shows the error; keep the dialog open */
    } finally {
      setBusy(false);
    }
  };
  return (
    <ModalShell
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={title}
      width={440}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className={modalCancelBtn} onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={danger ? dangerBtn : modalPrimaryBtn} onClick={run} disabled={busy}>
            {busy && <Loader2 className="w-4 h-4 animate-spin" />} {confirmLabel}
          </button>
        </div>
      }
    >
      <div className="text-[14px] text-gyment-text/85 leading-relaxed">{body}</div>
    </ModalShell>
  );
}
