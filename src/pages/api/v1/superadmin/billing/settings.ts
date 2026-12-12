/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types for the billing models are loose until `prisma generate` is re-run */
import type { NextApiRequest, NextApiResponse } from 'next';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { adminDB } from '@loaders/prisma';
import { getBillingConfig } from '@/lib/billing/service';
import { MAX_GRACE_DAYS } from '@/lib/billing/rules';
import { sendBillingError, actorId } from '@/lib/billing/http';

function intIn(v: unknown, min: number, max: number, name: string) {
  const n = Number(v);
  if (!Number.isInteger(n) || n < min || n > max) throw Object.assign(new Error(`${name} must be a whole number between ${min} and ${max}.`), { http: 400 });
  return n;
}
const optText = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return res.status(200).json({ status: true, data: await getBillingConfig() });
    if (req.method === 'PUT') {
      const b = req.body || {};
      const graceDays = intIn(b.graceDays, 0, MAX_GRACE_DAYS, 'Grace period');
      const dueSoonDays = intIn(b.dueSoonDays, 1, 30, 'Reminder window');
      const upiId = optText(b.upiId, 100);
      if (upiId && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(upiId)) return res.status(400).json({ status: false, message: 'UPI ID looks invalid (e.g. gyment@okaxis).' });
      const data = { graceDays, dueSoonDays, billingUpiId: upiId, billingPayeeName: optText(b.payeeName, 100), billingBankDetails: optText(b.bankDetails, 1000) };
      await (adminDB as any).platformConfig.upsert({ where: { key: 'platform' }, update: data, create: { key: 'platform', ...data }, select: { key: true } });
      await adminDB.auditLog.create({
        data: { type: 'SETTINGS', action: 'Billing settings updated', details: `Grace ${graceDays}d · reminder ${dueSoonDays}d`, actorAdminId: actorId(req) },
      });
      return res.status(200).json({ status: true, message: 'Billing settings saved', data: await getBillingConfig() });
    }
    res.setHeader('Allow', ['GET', 'PUT']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  } catch (error: any) {
    if (error?.http === 400) return res.status(400).json({ status: false, message: error.message });
    return sendBillingError(res, error, 'Failed to save billing settings');
  }
}

export default withSuperAdminAuth(handler);
