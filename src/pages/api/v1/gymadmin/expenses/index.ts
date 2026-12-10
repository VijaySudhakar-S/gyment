/** GET ?month=YYYY-MM — expenses, money in/out and profit · POST — add an expense · POST {copy:[...]} — copy last month. Owner only. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { copyLastMonth, createExpense, expenseMonth, profitTrend, validMonth } from '@/lib/gymadmin/expenses/service';
import { ok, parsePaging, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.user!.role !== 'GYM_ADMIN') throw new TeamError('Only the gym owner can see expenses and profit.', 403);
    if (req.method === 'GET' && req.query.trend) return ok(res, await profitTrend(req.db!, Math.min(12, Math.max(3, Number(req.query.trend) || 6))));
    if (req.method === 'GET') return ok(res, await expenseMonth(req.db!, validMonth(req.query.month), parsePaging(req.query, 20)));
    if (req.method === 'POST') {
      if (Array.isArray(req.body?.copy)) {
        const n = await copyLastMonth(req.db!, req.user!.id, validMonth(req.body.month), req.body.copy.map(String));
        return ok(res, { copied: n }, `Copied ${n} expense${n === 1 ? '' : 's'}`);
      }
      return ok(res, await createExpense(req.db!, req.user!.id, req.body ?? {}), 'Expense added', 201);
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not save the expense.');
  }
}

export default withGymAuth(handler);
