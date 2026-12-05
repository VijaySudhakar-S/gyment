import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { runBillingCycle } from '@/lib/billing/service';

/** "Run billing check" button — same job the daily cron runs. Safe to run any number of times. */
async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
  }
  try {
    const data = await runBillingCycle();
    return res.status(200).json({ status: true, message: 'Billing check complete', data });
  } catch (error: any) {
    LoggerInstance.error('Billing cycle (manual) error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: 'Failed to run billing check' });
  }
}

export default withSuperAdminAuth(handler);
