/**
 * POST /api/v1/member/auth/help { phone }
 * Forgot PIN: the gyms this mobile number belongs to, with each gym's WhatsApp number,
 * so the member can ask the front desk for a new app link. Rate limited per network.
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import { adminDB } from '@/lib/db/prisma';
import { normalizePhone } from '@/lib/gyms/validate';
import { okJson, sendMemberError } from '@/lib/member-app/http';
import { addHit, clientIp, hitsIn } from '@/lib/http/rateLimit';
import type { MemberPinHelp } from '@/types/memberApp';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  const key = `member:help:${clientIp(req)}`;
  if (hitsIn(key, 15 * 60 * 1000) >= 10) return res.status(429).json({ status: false, message: 'Too many tries from this network. Please wait a few minutes.' });
  addHit(key);
  try {
    const phone = normalizePhone(req.body?.phone);
    if (!phone) return res.status(400).json({ status: false, field: 'phone', message: 'Enter your 10-digit mobile number first.' });
    const rows = await adminDB.memberDirectory.findMany({
      where: { phone, gym: { status: { in: ['ACTIVE', 'TRIAL'] } } },
      orderBy: { createdAt: 'asc' },
      select: { gym: { select: { id: true, name: true, city: true, contactPhone: true, ownerPhone: true } } },
    });
    const gyms: MemberPinHelp[] = rows
      .map((r) => ({ gymId: r.gym.id, name: r.gym.name, place: r.gym.city ?? '', whatsapp: normalizePhone(r.gym.contactPhone || r.gym.ownerPhone || '') || null }))
      .filter((g) => g.whatsapp);
    return okJson(res, gyms);
  } catch (e) {
    return sendMemberError(res, e, 'Could not find your gym. Please try again.');
  }
}
