/** GET — everything needed to show, print or WhatsApp a payment receipt. */
import { withPermission } from '@/lib/gymadmin/permissions';
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { adminDB } from '@loaders/prisma';
import { getBranding, getProfile } from '@/lib/gymadmin/settings/service';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';
import type { ReceiptData } from '@/types/receipt';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  try {
    const db = req.db!;
    const p = await db.payment.findUnique({
      where: { id: String(req.query.id) },
      include: { member: { select: { id: true, firstName: true, lastName: true, memberCode: true, phone: true } }, subscription: { select: { startDate: true, endDate: true, totalAmount: true, paidAmount: true, balanceAmount: true, plan: { select: { name: true } } } } },
    });
    if (!p) throw new TeamError('Receipt not found.', 404);
    const [profile, branding, by] = await Promise.all([
      getProfile(db, req.user!.gymId),
      getBranding(db).catch(() => ({ logo: null })),
      p.recordedByUserId ? adminDB.user.findUnique({ where: { id: p.recordedByUserId }, select: { name: true } }).catch(() => null) : Promise.resolve(null),
    ]);
    const s = p.subscription;
    const data: ReceiptData = {
      gym: { name: profile.gymName, address: profile.address, phone: profile.phone, email: profile.email, upiId: profile.upiId, paymentNote: profile.paymentNote, logo: (branding as { logo: string | null }).logo ?? null },
      number: p.invoiceNumber,
      paidAt: p.paymentDate.toISOString(),
      amount: Number(p.amount),
      method: p.paymentMethod,
      reference: p.transactionRef,
      note: p.notes,
      member: { id: p.member.id, name: `${p.member.firstName} ${p.member.lastName}`.trim(), code: p.member.memberCode, phone: p.member.phone },
      plan: s ? { name: s.plan.name, startDate: s.startDate.toISOString(), endDate: s.endDate.toISOString(), total: Number(s.totalAmount), paid: Number(s.paidAmount), balance: Number(s.balanceAmount) } : null,
      receivedBy: by?.name ?? null,
    };
    return ok(res, data);
  } catch (e) {
    return sendTeamError(res, e, 'Could not load the receipt.');
  }
}

export default withGymAuth(withPermission('payments.collect', handler));
