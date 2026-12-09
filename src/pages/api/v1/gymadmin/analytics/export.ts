/** GET /api/v1/gymadmin/analytics/export?type=members|payments|checkins&range=… — CSV (Standard analytics and above). */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { exportCsv } from '@/lib/gymadmin/analytics/service';
import { pick, sendTeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const type = pick(req.query.type, ['members', 'payments', 'checkins'] as const, 'payments');
    const range = pick(req.query.range, ['7d', '28d', 'month', 'last_month', '3m', 'custom'] as const, 'month');
    const body = await exportCsv(req.db!, type, range, { from: String(req.query.from || ''), to: String(req.query.to || '') });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${type}.csv"`);
    return res.status(200).send('﻿' + body);
  } catch (e) {
    return sendTeamError(res, e, 'Could not export.');
  }
}

export default withGymAuth(withPermission('reports.export', withPlan({ analytics: 'moderate' }, handler)));
