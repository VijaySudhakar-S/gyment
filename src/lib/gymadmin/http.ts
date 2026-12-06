/* Error + paging helpers shared by the gym-admin API routes (team, plans, members). */
import type { NextApiResponse } from 'next';
import LoggerInstance from '@/lib/logger';

/** A user-facing problem (bad input, not allowed, conflict). */
export class TeamError extends Error {
  constructor(
    message: string,
    public status = 400,
    public field: string | null = null,
    public code: string | null = null,
  ) {
    super(message);
  }
}

export function sendTeamError(res: NextApiResponse, error: unknown, fallback: string) {
  if (error instanceof TeamError) {
    return res.status(error.status).json({ status: false, message: error.message, field: error.field, code: error.code });
  }
  const e = error as { code?: string; message?: string };
  if (e?.code === 'P2002') return res.status(409).json({ status: false, message: 'That email or mobile number is already in use.' });
  LoggerInstance.error('%s: %o', fallback, e?.message || error);
  return res.status(500).json({ status: false, message: fallback });
}

export const ok = <T>(res: NextApiResponse, data: T, message = 'OK', status = 200) => res.status(status).json({ status: true, message, data });

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v);

export function parsePaging(q: Record<string, unknown>, defSize = 10) {
  const n = (v: unknown, d: number) => {
    const x = Number(one(v));
    return Number.isInteger(x) && x > 0 ? x : d;
  };
  const pageSize = Math.min(50, n(q.pageSize, defSize));
  const page = Math.min(10_000, n(q.page, 1));
  const search = String(one(q.search) ?? '').trim().slice(0, 80);
  return { page, pageSize, search, skip: (page - 1) * pageSize };
}

export const pick = <T extends string>(v: unknown, allowed: readonly T[], def: T): T => (allowed.includes(one(v) as T) ? (one(v) as T) : def);

export const pageMeta = (total: number, page: number, pageSize: number) => {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  return { total, totalPages, page: Math.min(page, totalPages), pageSize };
};

/** Same class, clearer name outside the team module. */
export { TeamError as InputError };
