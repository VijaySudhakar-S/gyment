import { adminDB } from '@loaders/prisma';
import type { SupportContact } from '@/types/support';

/** How gyms reach the Gyment team (Super admin → Settings → Business details). Only old columns are read. */
export async function getSupportContact(): Promise<SupportContact> {
  const c = await adminDB.platformConfig
    .findUnique({ where: { key: 'platform' }, select: { platformName: true, supportEmail: true, supportPhone: true } })
    .catch(() => null);
  return { name: c?.platformName || 'Gyment', phone: c?.supportPhone || null, email: c?.supportEmail || null };
}
