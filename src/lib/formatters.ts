/**
 * Display formatters shared across the app (pure, no React).
 * All dates are shown in India time.
 */

const IST = 'Asia/Kolkata';

/** ₹1,499 — whole rupees */
export function fmtRs(n: number): string {
  return '₹' + Math.round(n).toLocaleString('en-IN');
}

/** ₹1,499 or ₹749.50 — keeps paise only when there are some */
export function fmtMoney(n: number | null | undefined): string {
  const v = Number(n ?? 0);
  const hasPaise = Math.round(v * 100) % 100 !== 0;
  return '₹' + v.toLocaleString('en-IN', { minimumFractionDigits: hasPaise ? 2 : 0, maximumFractionDigits: 2 });
}

/** ₹999 · ₹27.0k · ₹1.4L — for chart axes and tight spaces */
export function shortMoney(n: number): string {
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${Math.round(n)}`;
}

/** 5 Dec 2026 (or 5 Dec) */
export function fmtDate(d: string | Date | null | undefined, withYear = true): string {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', ...(withYear ? { year: 'numeric' } : {}), timeZone: IST });
}

/** Today as YYYY-MM-DD in India (for date inputs). */
export function todayIST(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: IST }).format(new Date());
}

/** 42% or — */
export const pct = (v: number | null | undefined) => (v === null || v === undefined ? '—' : `${v}%`);

/** "1 gym" / "3 gyms" */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** First letter of the first word (avatar). */
export function initials(name: string): string {
  if (!name) return '';
  return name
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 1)
    .join('')
    .toUpperCase();
}

/** First letters of the first two words: "Iron Den" → "ID". */
export function initials2(name: string | null | undefined, fallback = ''): string {
  const out = (name || '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 1)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return out || fallback;
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 Dec" */
export function timeAgo(iso: string, now = Date.now()): string {
  const t = new Date(iso).getTime();
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  if (d === 1) return 'yesterday';
  if (d < 7) return `${d} days ago`;
  return new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST });
}

/** Today / Yesterday / This week / Earlier (India days) */
export function dayGroup(iso: string, now = new Date()): string {
  const ist = (d: Date) => new Date(d.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  const a = ist(new Date(iso));
  if (a === ist(now)) return 'Today';
  if (a === ist(new Date(now.getTime() - 86_400_000))) return 'Yesterday';
  if (now.getTime() - new Date(iso).getTime() < 7 * 86_400_000) return 'This week';
  return 'Earlier';
}

/** "ACTIVE" → "Active" */
export const titleCase = (s: string) => (s ? s.charAt(0) + s.slice(1).toLowerCase().replace(/_/g, ' ') : s);
