/** POST /api/v1/gymadmin/unlock { password } — unlock a locked desk screen with the signed-in person's own password. */
import type { NextApiResponse } from 'next';
import bcrypt from 'bcryptjs';
import { adminDB } from '@loaders/prisma';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { addHit, clearHits, hitsIn } from '@/lib/http/rateLimit';

const WINDOW = 15 * 60 * 1000;

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const key = `unlock:${req.user!.id}`;
  if (hitsIn(key, WINDOW) >= 8) return res.status(429).json({ status: false, code: 'TOO_MANY_TRIES', message: 'Too many wrong tries. Log out and sign in again.' });
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const u = await adminDB.user.findUnique({ where: { id: req.user!.id }, select: { passwordHash: true } });
  if (!password || !u?.passwordHash || !(await bcrypt.compare(password, u.passwordHash))) {
    addHit(key);
    return res.status(400).json({ status: false, field: 'password', message: 'That password is wrong.' });
  }
  clearHits(key);
  return res.status(200).json({ status: true, message: 'Unlocked' });
}

export default withGymAuth(handler);
