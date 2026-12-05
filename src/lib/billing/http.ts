/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types for the billing models are loose until `prisma generate` is re-run */
import type { NextApiResponse } from 'next';
import LoggerInstance from '@/lib/logger';
import { BillingRuleError } from './rules';
import { BillingConflict, BillingNotFound } from './service';

/** Map billing errors to HTTP responses (400 rule, 404 missing, 409 conflict). */
export function sendBillingError(res: NextApiResponse, error: any, fallback: string) {
  if (error instanceof BillingRuleError) return res.status(400).json({ status: false, message: error.message, field: error.field ?? null });
  if (error instanceof BillingNotFound) return res.status(404).json({ status: false, message: error.message });
  if (error instanceof BillingConflict) return res.status(409).json({ status: false, message: error.message });
  if (error?.code === 'P2002') return res.status(409).json({ status: false, message: 'This payment reference was already recorded.' });
  LoggerInstance.error('%s: %o', fallback, error?.message || error);
  return res.status(500).json({ status: false, message: fallback });
}

export const actorId = (req: any): string | null => req.user?.id ?? null;

export function paymentView(p: any) {
  return {
    id: p.id,
    subscriptionId: p.subscriptionId,
    gymId: p.gymId,
    amount: Number(p.amount),
    method: p.method,
    status: p.status,
    reference: p.reference ?? null,
    paidAt: new Date(p.paidAt).toISOString(),
    note: p.note ?? null,
    receiptNo: p.receiptNo,
    provider: p.provider,
    recordedBy: p.recordedBy?.name ?? null,
    voidedReason: p.voidedReason ?? null,
    voidedAt: p.voidedAt ? new Date(p.voidedAt).toISOString() : null,
    createdAt: new Date(p.createdAt).toISOString(),
  };
}
