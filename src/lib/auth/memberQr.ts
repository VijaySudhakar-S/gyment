import crypto from 'crypto';
import config from '@/lib/config';

/*
 * Personal member QR (member card / phone screen), scanned at the front desk.
 * Format: GYMENT-MQ:v1:<memberId>:<signature>   — signature binds the member to this gym.
 */
const PREFIX = 'GYMENT-MQ:v1';
const secret = () => {
  const s = process.env.GYM_QR_SECRET || config.adminkeys?.private_key;
  if (!s) throw new Error('Server misconfiguration: no secret available for QR signing');
  return s;
};
const sign = (gymId: string, memberId: string) => crypto.createHmac('sha256', secret()).update(`${PREFIX}:${gymId}:${memberId}`).digest('base64url').slice(0, 24);

export const memberQrToken = (gymId: string, memberId: string) => `${PREFIX}:${memberId}:${sign(gymId, memberId)}`;

/** The member id inside a genuine code for this gym, or null. */
export function readMemberQr(scanned: string, gymId: string): string | null {
  const m = String(scanned || '').match(/GYMENT-MQ:v1:([A-Za-z0-9-]+):([A-Za-z0-9_-]+)/);
  if (!m) return null;
  const expected = Buffer.from(sign(gymId, m[1]));
  const given = Buffer.from(m[2]);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected) ? m[1] : null;
}
