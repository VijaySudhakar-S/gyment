/**
 * Small in-process rate limits (login / signup / password tries). Free, no Redis.
 * One server process: fine for a single Node server. With several servers each keeps its own count.
 */
import type { NextApiRequest } from 'next';

/**
 * The caller's address. `X-Forwarded-For` can be typed by anyone, so it is only trusted when the app
 * runs behind your own proxy (Nginx, Vercel, Cloudflare…) and TRUST_PROXY=true is set.
 * Then the proxy's own entry — the last one — is used, which a client can't fake.
 */
export function clientIp(req: NextApiRequest): string {
  if (process.env.TRUST_PROXY === 'true') {
    const real = req.headers['x-real-ip'];
    if (typeof real === 'string' && real.trim()) return real.trim();
    const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (xff.length) return xff[xff.length - 1];
  }
  return req.socket?.remoteAddress || 'unknown';
}

const g = globalThis as unknown as { __rl?: Map<string, number[]> };
const store: Map<string, number[]> = g.__rl ?? (g.__rl = new Map<string, number[]>());

/** How many hits `key` has in the last `windowMs`. */
export function hitsIn(key: string, windowMs: number) {
  const now = Date.now();
  const list = (store.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length) store.set(key, list);
  else store.delete(key);
  return list.length;
}

export function addHit(key: string) {
  const list = store.get(key);
  if (list) list.push(Date.now());
  else store.set(key, [Date.now()]);
}

export function clearHits(key: string) {
  store.delete(key);
}

/** Minutes until the oldest hit in the window drops out (for "try again in N minutes"). */
export function minutesLeft(key: string, windowMs: number) {
  const list = store.get(key);
  if (!list?.length) return 0;
  return Math.max(1, Math.ceil((list[0] + windowMs - Date.now()) / 60000));
}

// keep memory bounded
if (!(globalThis as { __rlSweep?: boolean }).__rlSweep) {
  (globalThis as { __rlSweep?: boolean }).__rlSweep = true;
  setInterval(() => {
    const now = Date.now();
    for (const [k, v] of store) if (!v.length || now - v[v.length - 1] > 24 * 3600_000) store.delete(k);
  }, 30 * 60_000).unref?.();
}
