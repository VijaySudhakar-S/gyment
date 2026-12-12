/** GET /api/v1/gymadmin/export?kind=members|payments|checkins → CSV download. Gym owner only. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';
import { EXPORT_KINDS, exportRows, type ExportKind } from '@/lib/gymadmin/export/csv';

export const config = { api: { responseLimit: false } };

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  if (req.user!.role !== 'GYM_ADMIN') return res.status(403).json({ status: false, code: 'NO_PERMISSION', message: 'Only the gym owner can download data.' });
  const kind = String(req.query.kind || '') as ExportKind;
  if (!EXPORT_KINDS.includes(kind)) return res.status(400).json({ status: false, message: 'Choose members, payments or checkins.' });

  const stamp = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  const safeGym = (req.user!.gymName || 'gym').replace(/[^\w-]+/g, '-').slice(0, 40);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeGym}-${kind}-${stamp}.csv"`);
  res.setHeader('Cache-Control', 'no-store');
  try {
    for await (const chunk of exportRows(req.db!, kind)) res.write(chunk);
    res.end();
  } catch (e) {
    LoggerInstance.error('Export error: %o', (e as Error)?.message || e);
    if (!res.headersSent) res.status(500).json({ status: false, message: 'Could not export.' });
    else res.end();
  }
}

export default withGymAuth(handler);
