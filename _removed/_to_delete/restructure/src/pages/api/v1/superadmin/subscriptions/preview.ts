import type { NextApiRequest, NextApiResponse } from 'next';

/** Retired: plan changes are upgrades-only now. Use /api/v1/superadmin/subscriptions/upgrade. */
export default function handler(_req: NextApiRequest, res: NextApiResponse) {
  return res.status(410).json({ status: false, message: 'Use /api/v1/superadmin/subscriptions/upgrade (GET for a quote).' });
}
