import crypto from 'crypto';
import config from '@/lib/config';

/*
 * Gym entrance QR codes.
 * Format: GYMENT-QR:v1:<gymId>:<signature>
 * The signature is an HMAC of the gym id with a server secret, so a code can't
 * be forged or reused at another gym. Set GYM_QR_SECRET to rotate all posters.
 */
const PREFIX = 'GYMENT-QR:v1';

function secret(): string {
  const s = process.env.GYM_QR_SECRET || config.adminkeys?.private_key;
  if (!s) throw new Error('Server misconfiguration: no secret available for QR signing');
  return s;
}

const sign = (gymId: string) =>
  crypto.createHmac('sha256', secret()).update(`${PREFIX}:${gymId}`).digest('base64url').slice(0, 32);

export function gymQrToken(gymId: string): string {
  return `${PREFIX}:${gymId}:${sign(gymId)}`;
}

/** True only for a genuine code issued for this gym. */
export function verifyGymQrToken(scanned: string, gymId: string): boolean {
  // Accept the raw code or a URL containing it (e.g. /member?qr=...)
  let text = String(scanned || '');
  try {
    text = decodeURIComponent(text);
  } catch {
    /* keep as-is */
  }
  const match = text.match(/GYMENT-QR:v1:[A-Za-z0-9-]+:[A-Za-z0-9_-]+/);
  const parts = (match ? match[0] : '').split(':');
  if (parts.length !== 4 || `${parts[0]}:${parts[1]}` !== PREFIX || parts[2] !== gymId) return false;
  const expected = Buffer.from(sign(gymId));
  const given = Buffer.from(parts[3]);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected);
}
