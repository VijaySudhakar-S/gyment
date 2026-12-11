import type { NextApiResponse } from 'next';
import { logActivity } from '@/lib/gymadmin/members/actions';
import type { Prisma } from '@tenantDB/index';
import { withPlan } from '@helpers/entitlements';
import { withGymAuth, GymAuthRequest } from '@helpers/withGymAuth';
import LoggerInstance from '@loaders/logger';
import { parseWorkoutBody } from '@/lib/workouts/validate';

/**
 * GET  /api/v1/gymadmin/members/:id/workouts → member's workout plans
 * POST /api/v1/gymadmin/members/:id/workouts → create a plan
 *
 * Admins can manage any member. Trainers only members assigned to them.
 * Front desk can view.
 */
export async function trainerRecordFor(req: GymAuthRequest) {
  return req.db!.trainer.findFirst({ where: { userId: req.user!.id, status: { not: 'INACTIVE' } }, select: { id: true } });
}

async function handler(req: GymAuthRequest, res: NextApiResponse) {
  try {
    const memberId = String(req.query.id);
    const db = req.db!;
    const workouts = db.workoutPlan; // regenerate tenant Prisma client for types

    const member = await db.member.findUnique({ where: { id: memberId }, select: { id: true, assignedTrainerId: true } });
    if (!member) return res.status(404).json({ status: false, message: 'Member not found' });

    const role = req.user!.role;
    let trainerId: string | null = null;
    if (role === 'TRAINER') {
      const t = await trainerRecordFor(req);
      if (!t || member.assignedTrainerId !== t.id) {
        return res.status(403).json({ status: false, message: 'You can only manage workouts for members assigned to you.' });
      }
      trainerId = t.id;
    }

    if (req.method === 'GET') {
      const list = await workouts.findMany({
        where: { memberId },
        orderBy: [{ isActive: 'desc' }, { updatedAt: 'desc' }],
        include: { trainer: { select: { id: true, name: true } } },
      });
      return res.status(200).json({ status: true, data: list });
    }

    if (req.method === 'POST') {
      if (role === 'RECEPTIONIST') {
        return res.status(403).json({ status: false, message: 'Only admins and trainers can create workout plans.' });
      }
      const data = parseWorkoutBody(req.body);
      const created = await workouts.create({
        data: { ...data, title: data.title!, exercises: data.exercises as unknown as Prisma.InputJsonValue, memberId, trainerId: trainerId ?? member.assignedTrainerId ?? null },
        include: { trainer: { select: { id: true, name: true } } },
      });
      await logActivity(db, memberId, 'workout', `Created the workout plan “${created.title}”`, req.user!.name);
      return res.status(201).json({ status: true, message: 'Workout plan created', data: created });
    }

    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ status: false, message: 'Method Not Allowed' });
  } catch (error) {
    const code = (error as { statusCode?: number })?.statusCode || 500;
    if (code === 500) LoggerInstance.error('Workouts API error: %o', (error as Error)?.message || error);
    return res.status(code).json({ status: false, message: code === 500 ? 'Could not load workout plans.' : (error as Error).message });
  }
}

export default withGymAuth(withPlan({ feature: 'trainer_workouts' }, handler));
