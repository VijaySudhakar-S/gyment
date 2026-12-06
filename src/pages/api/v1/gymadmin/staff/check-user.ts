/**
 * GET /api/v1/gymadmin/staff/check-user?email=…|phone=…
 * Tells the Add forms whether a Gyment account already exists (so no password is needed).
 * Never reveals which other gyms the person works at.
 */
import type { NextApiResponse } from 'next';
import { withGymAuth, withGymRole, type GymAuthRequest } from '@helpers/withGymAuth';
import { checkAccount } from '@/lib/gymadmin/team/accounts';
import { normalizePhone } from '@/lib/gyms/validate';
import { ok, sendTeamError } from '@/lib/gymadmin/team/http';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const email = String(req.query.email || '').trim().toLowerCase();
    const phone = normalizePhone(req.query.phone);
    if (!EMAIL_RE.test(email) && !phone) return res.status(400).json({ status: false, message: 'Send a valid email or mobile number.' });
    return ok(res, await checkAccount(req.user!.gymId, EMAIL_RE.test(email) ? email : null, phone));
  } catch (e) {
    return sendTeamError(res, e, 'Could not check the account.');
  }
}

export default withGymAuth(withGymRole(['GYM_ADMIN'], handler));
