import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import { gymQrToken } from '@/lib/auth/gymQr';

/** GET /api/v1/gymadmin/attendance/qr → the gym's signed entrance QR payload. */
async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  if (!['GYM_ADMIN', 'RECEPTIONIST'].includes(req.user!.role)) {
    return res.status(403).json({ status: false, message: 'Only admins and front desk can view the check-in QR.' });
  }
  return res.status(200).json({
    status: true,
    data: { token: gymQrToken(req.user!.gymId), gymName: req.user!.gymName },
  });
}

export default withGymAuth(withPermission('checkin', withPlan({ feature: 'attendance_qr' }, handler)));
