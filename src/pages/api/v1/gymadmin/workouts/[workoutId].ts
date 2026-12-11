import type { NextApiResponse } from 'next';
import { logActivity } from '@/lib/gymadmin/members/actions';
import type { Prisma } from '@tenantDB/index';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';
import { parseWorkoutBody } from '@/lib/workouts/validate';

/** PUT / DELETE a single workout plan. Trainers only for their assigned members. */
async function handler(req: GymAuthRequest, res: NextApiResponse) {
  if (!['PUT', 'DELETE'].includes(req.method || '')) {
    res.setHeader('Allow', ['PUT', 'DELETE']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  }
  try {
    const role = req.user!.role;
    if (role === 'RECEPTIONIST') {
      return res.status(403).json({ status: false, message: 'Only admins and trainers can change workout plans.' });
    }
    const db = req.db!;
    const workouts = db.workoutPlan;
    const id = String(req.query.workoutId);

    const plan = await workouts.findUnique({
      where: { id },
      select: { id: true, title: true, memberId: true, member: { select: { assignedTrainerId: true } } },
    });
    if (!plan) return res.status(404).json({ status: false, message: 'Workout plan not found' });

    if (role === 'TRAINER') {
      const t = await db.trainer.findFirst({ where: { userId: req.user!.id, status: { not: 'INACTIVE' } }, select: { id: true } });
      if (!t || plan.member.assignedTrainerId !== t.id) {
        return res.status(403).json({ status: false, message: 'You can only manage workouts for members assigned to you.' });
      }
    }

    if (req.method === 'DELETE') {
      await workouts.delete({ where: { id } });
      await logActivity(db, plan.memberId, 'workout', `Deleted the workout plan “${plan.title}”`, req.user!.name);
      return res.status(200).json({ status: true, message: 'Workout plan deleted' });
    }

    const data = parseWorkoutBody(req.body, true);
    const updated = await workouts.update({
      where: { id },
      data: { ...data, exercises: data.exercises as unknown as Prisma.InputJsonValue | undefined },
      include: { trainer: { select: { id: true, name: true } } },
    });
    await logActivity(db, plan.memberId, 'workout', `Updated the workout plan “${updated.title}”`, req.user!.name);
    return res.status(200).json({ status: true, message: 'Workout plan updated', data: updated });
  } catch (error) {
    const code = (error as { statusCode?: number })?.statusCode || 500;
    if (code === 500) LoggerInstance.error('Workout update error: %o', (error as Error)?.message || error);
    return res.status(code).json({ status: false, message: code === 500 ? 'Could not save the workout plan.' : (error as Error).message });
  }
}

export default withGymAuth(withPlan({ feature: 'trainer_workouts' }, handler));
