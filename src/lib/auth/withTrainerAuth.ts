/**
 * Trainer-app endpoints (/api/v1/trainer/*).
 *  - signed in as a gym TRAINER (via withGymAuth: account + gym link active, gym not suspended)
 *  - the gym's plan includes `trainers` (plus `feature` when given)
 *  - the login is linked to an active trainer profile in the gym
 */
import type { NextApiResponse } from 'next';
import type { FeatureKey } from '@/constants/planFeatures';
import { FEATURE_LABELS } from '@/data/plans';
import { getGymEntitlements, type GymEntitlements } from './entitlements';
import { withGymAuth, type GymAuthRequest } from './withGymAuth';

export interface TrainerAuthRequest extends GymAuthRequest {
  trainer: { id: string; name: string; status: string };
  entitlements: GymEntitlements;
}

type Handler = (req: TrainerAuthRequest, res: NextApiResponse) => unknown | Promise<unknown>;

const deny = (res: NextApiResponse, status: number, code: string, message: string) => res.status(status).json({ status: false, code, message });

export function withTrainerAuth(handler: Handler, options: { feature?: FeatureKey | FeatureKey[]; featureMethods?: string[] } = {}) {
  return withGymAuth(async (req, res) => {
    const role = req.user!.role;
    if (role !== 'TRAINER' && role !== 'GYM_ADMIN') return deny(res, 403, 'NOT_TRAINER', 'This app is for trainers. Please use the gym dashboard.');

    const ent = await getGymEntitlements(req.user!.gymId);
    if (!ent) return deny(res, 402, 'NO_SUBSCRIPTION', 'Your gym’s Gyment subscription isn’t active. Please contact the gym owner.');
    if (!ent.enabledFeatures.trainers) {
      return deny(res, 403, 'FEATURE_NOT_IN_PLAN', `Trainer logins aren’t included in your gym’s ${ent.planName} plan. Please contact the gym owner.`);
    }
    const applies = !options.featureMethods || options.featureMethods.includes(req.method || '');
    const missing = applies ? ([] as FeatureKey[]).concat(options.feature ?? []).find((f) => !ent.enabledFeatures[f]) : undefined;
    if (missing) {
      return deny(res, 403, 'FEATURE_NOT_IN_PLAN', `${FEATURE_LABELS[missing] || missing} isn’t included in your gym’s ${ent.planName} plan.`);
    }

    const trainer = await req.db!.trainer.findUnique({ where: { userId: req.user!.id }, select: { id: true, name: true, status: true } });
    // an admin only gets in when they also coach (Team → "Also works as a trainer")
    if (!trainer && role === 'GYM_ADMIN') return deny(res, 403, 'NOT_TRAINER', 'Turn on “Also works as a trainer” in Team to use the trainer app.');
    if (!trainer) return deny(res, 403, 'NO_TRAINER_PROFILE', 'Your trainer profile is missing. Ask the gym owner to add you on the Trainers page.');
    if (trainer.status === 'INACTIVE') return deny(res, 403, 'TRAINER_INACTIVE', 'Your trainer account is inactive. Please contact the gym owner.');

    const r = req as TrainerAuthRequest;
    r.trainer = trainer;
    r.entitlements = ent;
    return handler(r, res);
  });
}
