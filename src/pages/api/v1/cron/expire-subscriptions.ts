import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { runBillingCycle } from '@/lib/billing/service';
import { releaseReadyCommissions } from '@/lib/dealer/commission';
import { resetAllDemoGyms } from '@/lib/demo/gyms';

/** Daily billing job (Vercel cron or any scheduler with CRON_SECRET). Idempotent. */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({
      status: false,
      message: `Method ${req.method} Not Allowed`,
    });
  }

  const authHeader = req.headers.authorization;
  const cronSecret = req.headers['x-cron-secret'];
  
  const expectedSecret = process.env.CRON_SECRET;
  
  if (!expectedSecret) {
    LoggerInstance.warn('CRON_SECRET environment variable is not configured');
    if (process.env.NODE_ENV === 'production') {
      return res.status(401).json({ status: false, message: 'Cron is disabled until CRON_SECRET is set' });
    }
  }

  const isVercelCronAuth = authHeader === `Bearer ${expectedSecret}`;
  const isCustomCronAuth = cronSecret === expectedSecret;

  if (expectedSecret && !isVercelCronAuth && !isCustomCronAuth) {
    LoggerInstance.warn('Unauthorized cron invocation attempt');
    return res.status(401).json({ status: false, message: 'Unauthorized' });
  }

  try {
    const billing = await runBillingCycle();
    // partner commissions past the refund window become payable
    const commissionsReady = await releaseReadyCommissions();
    // partners' demo gyms start every day fresh (runs at night; one failure never stops billing)
    const demos = await resetAllDemoGyms().catch((e) => {
      LoggerInstance.error('Demo reset error: %o', e?.message || e);
      return null;
    });
    const data = { ...billing, commissionsReady, demos };
    LoggerInstance.info('Billing cycle: %d changes, %d gyms suspended', data.processedCount, data.suspendedGymCount);
    return res.status(200).json({ status: true, message: 'Billing cycle complete', data });
  } catch (error: any) {
    LoggerInstance.error('Billing cycle (cron) error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: 'Billing cycle failed' });
  }
}
