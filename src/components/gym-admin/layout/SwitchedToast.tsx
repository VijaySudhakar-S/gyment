'use client';

import { useEffect } from 'react';
import { App } from 'antd';

/** After "Switch gym" the app reloads; say where you are now. */
export function SwitchedToast() {
  const { message } = App.useApp();
  useEffect(() => {
    let name: string | null = null;
    try {
      name = sessionStorage.getItem('gyment_switched');
      sessionStorage.removeItem('gyment_switched');
    } catch {
      /* ignore */
    }
    if (name) setTimeout(() => message.success(`Switched to ${name}`), 400);
  }, [message]);
  return null;
}
