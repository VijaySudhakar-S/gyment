'use client';

import { App } from 'antd';
import { usePermissions } from '@/hooks/usePermissions';
import type { PermissionKey } from '@/constants/staffPermissions';

/** `'owner'` = things only the gym owner can ever do (not a switch). */
export type RestrictKey = PermissionKey | 'owner';

/**
 * Staff see every button; ones the owner hasn't allowed explain themselves instead of hiding.
 * `lock(key, what, fn)` returns fn when allowed, otherwise a handler that shows the message.
 */
export function useRestricted() {
  const perm = usePermissions();
  const { message } = App.useApp();
  const allowed = (key: RestrictKey) => perm.isOwner || (key !== 'owner' && perm.can(key));
  const notify = (what: string, key?: RestrictKey) =>
    message.open({
      type: 'warning',
      key: 'restricted',
      duration: 4,
      content:
        key === 'owner'
          ? `${what} is only for the gym owner.`
          : `${what} is restricted by your gym owner. Ask them to allow it in Settings → Staff permissions.`,
    });
  const lock = <A extends unknown[]>(key: RestrictKey, what: string, fn: (...a: A) => void) =>
    allowed(key) ? fn : () => notify(what, key);
  return { allowed, notify, lock, ready: perm.ready };
}
