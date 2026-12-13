import type { NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { MemberAuthError } from './auth';
import { TeamError } from '@/lib/gymadmin/http';

/** One error shape for every member-app endpoint. */
export function sendMemberError(res: NextApiResponse, e: unknown, fallback: string) {
  if (e instanceof MemberAuthError) return res.status(e.http).json({ status: false, message: e.message, field: e.field, code: e.code });
  if (e instanceof TeamError) return res.status(e.status).json({ status: false, message: e.message, field: e.field, code: e.code });
  LoggerInstance.error(`${fallback}: %o`, (e as Error)?.message || e);
  return res.status(500).json({ status: false, message: fallback });
}

export const okJson = (res: NextApiResponse, data: unknown, message = 'ok', code = 200) => res.status(code).json({ status: true, message, data });
