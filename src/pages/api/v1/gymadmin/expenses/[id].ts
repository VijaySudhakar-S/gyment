/** PUT — edit an expense · DELETE — remove it. Owner only. */
import type { NextApiResponse } from 'next';
import { withGymAuth, type GymAuthRequest } from '@helpers/withGymAuth';
import { deleteExpense, updateExpense } from '@/lib/gymadmin/expenses/service';
import { ok, sendTeamError, TeamError } from '@/lib/gymadmin/http';

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    if (req.user!.role !== 'GYM_ADMIN') throw new TeamError('Only the gym owner can change expenses.', 403);
    const id = String(req.query.id);
    if (req.method === 'PUT') return ok(res, await updateExpense(req.db!, id, req.body ?? {}), 'Expense updated');
    if (req.method === 'DELETE') {
      await deleteExpense(req.db!, id);
      return ok(res, null, 'Expense deleted');
    }
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (e) {
    return sendTeamError(res, e, 'Could not change the expense.');
  }
}

export default withGymAuth(handler);
