/**
 * Report periods, in India calendar months. Pure — shared by the Revenue and Reports APIs and unit-tested.
 *
 *  THIS_MONTH  1st → now                 vs  same days of last month (like-for-like)
 *  LAST_MONTH  full last month           vs  the month before
 *  LAST_3      last 3 full months        vs  the 3 months before those
 *  CUSTOM      from-month → to-month     vs  the same number of months right before
 *  LIFETIME    everything                (no comparison)
 */

import type { RangeKey, RangeWindow as Window, ResolvedRange } from '@/types/analytics';
export type { RangeKey, Window, ResolvedRange };
export const RANGE_KEYS: RangeKey[] = ['THIS_MONTH', 'LAST_MONTH', 'LAST_3', 'LIFETIME', 'CUSTOM'];



const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** y/m (m 0-based, may overflow) → instant of 1st 00:00 IST */
export function istMonth(y: number, m: number): Date {
  const d = new Date(Date.UTC(y, m, 1));
  return new Date(`${d.toISOString().slice(0, 7)}-01T00:00:00+05:30`);
}

/** Today's calendar parts in India */
export function istParts(now: Date) {
  const [y, mo, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(now).split('-').map(Number);
  return { y, m: mo - 1, d };
}

const monthLabel = (y: number, m: number) => {
  const d = new Date(Date.UTC(y, m, 1));
  return `${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const spanLabel = (y: number, m: number, n: number) => (n === 1 ? monthLabel(y, m) : `${monthLabel(y, m).split(' ')[0]}${new Date(Date.UTC(y, m, 1)).getUTCFullYear() !== new Date(Date.UTC(y, m + n - 1, 1)).getUTCFullYear() ? ' ' + new Date(Date.UTC(y, m, 1)).getUTCFullYear() : ''} – ${monthLabel(y, m + n - 1)}`);

function monthsWindow(y: number, m: number, n: number): Window {
  return { from: istMonth(y, m), to: istMonth(y, m + n), label: spanLabel(y, m, n) };
}

/** 'YYYY-MM' → {y, m} */
function parseMonth(v: unknown): { y: number; m: number } | null {
  const s = String(v ?? '');
  const mt = /^(\d{4})-(\d{2})$/.exec(s);
  if (!mt) return null;
  const y = Number(mt[1]);
  const m = Number(mt[2]) - 1;
  return m >= 0 && m < 12 && y >= 2000 && y <= 2100 ? { y, m } : null;
}

export class RangeError400 extends Error {}

export function resolveRange(keyRaw: unknown, now: Date, fromMonth?: unknown, toMonth?: unknown, lifetimeStart?: Date): ResolvedRange {
  const key = (RANGE_KEYS.includes(keyRaw as RangeKey) ? keyRaw : 'THIS_MONTH') as RangeKey;
  const { y, m, d } = istParts(now);

  if (key === 'THIS_MONTH') {
    const from = istMonth(y, m);
    const prevFrom = istMonth(y, m - 1);
    // Same elapsed time into last month, capped at its end
    const elapsed = now.getTime() - from.getTime();
    const prevTo = new Date(Math.min(prevFrom.getTime() + elapsed, from.getTime()));
    return {
      key,
      current: { from, to: now, label: `${monthLabel(y, m)} (1–${d})` },
      previous: { from: prevFrom, to: prevTo, label: `${monthLabel(y, m - 1)} (1–${istParts(new Date(prevTo.getTime() - 1)).d})` },
      bucket: 'day',
    };
  }
  if (key === 'LAST_MONTH') {
    return { key, current: monthsWindow(y, m - 1, 1), previous: monthsWindow(y, m - 2, 1), bucket: 'day' };
  }
  if (key === 'LAST_3') {
    return { key, current: monthsWindow(y, m - 3, 3), previous: monthsWindow(y, m - 6, 3), bucket: 'month' };
  }
  if (key === 'CUSTOM') {
    const a = parseMonth(fromMonth);
    const b = parseMonth(toMonth) ?? a;
    if (!a || !b) throw new RangeError400('Pick a start and end month.');
    const n = (b.y - a.y) * 12 + (b.m - a.m) + 1;
    if (n < 1) throw new RangeError400('The end month must be on or after the start month.');
    if (n > 36) throw new RangeError400('Pick at most 36 months.');
    if (istMonth(a.y, a.m) > now) throw new RangeError400('That period hasn’t started yet.');
    const cur = monthsWindow(a.y, a.m, n);
    if (cur.to > now) cur.to = now; // don't count the future
    return { key, current: cur, previous: monthsWindow(a.y, a.m - n, n), bucket: n === 1 ? 'day' : 'month' };
  }
  const start = lifetimeStart && lifetimeStart < now ? lifetimeStart : istMonth(y, m - 11);
  const s = istParts(start);
  return { key: 'LIFETIME', current: { from: istMonth(s.y, s.m), to: now, label: 'Lifetime' }, previous: null, bucket: 'month' };
}

/** Bucket boundaries for a chart over a window. */
export function buckets(w: Window, bucket: 'day' | 'month'): { start: Date; end: Date; label: string }[] {
  const out: { start: Date; end: Date; label: string }[] = [];
  if (bucket === 'day') {
    for (let t = w.from.getTime(); t < w.to.getTime(); t += 86_400_000) {
      const start = new Date(t);
      const p = istParts(start);
      out.push({ start, end: new Date(Math.min(t + 86_400_000, w.to.getTime())), label: `${p.d} ${MONTHS[p.m]}` });
    }
    return out;
  }
  const s = istParts(w.from);
  for (let i = 0; ; i++) {
    const start = istMonth(s.y, s.m + i);
    if (start >= w.to) break;
    const end = istMonth(s.y, s.m + i + 1);
    out.push({ start, end: end > w.to ? w.to : end, label: monthLabel(s.y, s.m + i).replace(' 20', " '") });
  }
  return out;
}

/** % change, null when there's nothing to compare against */
export function pctChange(cur: number, prev: number | null | undefined): number | null {
  if (prev === null || prev === undefined) return null;
  if (prev === 0) return cur === 0 ? 0 : null;
  return Math.round(((cur - prev) / Math.abs(prev)) * 1000) / 10;
}
