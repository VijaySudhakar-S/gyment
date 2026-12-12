/**
 * GET  /api/v1/gymadmin/my-gyms            → gyms this login belongs to (for "Switch gym")
 * POST /api/v1/gymadmin/my-gyms { gymId }  → new session for that gym (same shape as login)
 * Any staff role; trainers use it from the trainer app too.
 */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';
import { SwitchError, listMyGyms, switchGym } from '@/lib/auth/gymSwitch';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') return res.status(200).json({ status: true, message: 'ok', data: await listMyGyms(req.user!.id, req.user!.gymId) });
    if (req.method === 'POST') {
      const gymId = typeof req.body?.gymId === 'string' ? req.body.gymId : '';
      if (!gymId) return res.status(400).json({ status: false, message: 'Choose a gym.' });
      return res.status(200).json({ status: true, message: 'Switched', data: await switchGym(req.user!.id, gymId) });
    }
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e: unknown) {
    if (e instanceof SwitchError) return res.status(e.http).json({ status: false, message: e.message, code: e.code });
    LoggerInstance.error('My gyms error: %o', (e as Error)?.message || e);
    return res.status(500).json({ status: false, message: 'Could not switch gym. Please try again.' });
  }
}

export default withGymAuth(handler);
