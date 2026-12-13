/* Run: node --experimental-strip-types scripts/check-plan-gates.ts — every member-app screen and API follows the gym plan. */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.join(process.cwd(), 'src');
// load the real memberFeatures() from the source (no DB / build needed)
const src = fs.readFileSync(path.join(ROOT, 'lib/member-app/service.ts'), 'utf8');
const fnSrc = src.match(/export const memberFeatures = \(ent: GymEntitlements\): MemberFeatures => \{[\s\S]*?\n\};/)![0]
  .replace('export const memberFeatures = (ent: GymEntitlements): MemberFeatures =>', 'return (ent) =>');
const memberFeatures = new Function(fnSrc)() as (e: unknown) => Record<string, boolean>;
let fail = 0, pass = 0;
const ok = (c: boolean, m: string) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// 1. feature mapping: all 2^6 combos of the member-app keys
const KEYS = ['attendance_qr', 'trainer_workouts', 'workout_logging', 'member_streaks', 'member_progress', 'member_leaderboard', 'payments'] as const;
for (let mask = 0; mask < 1 << KEYS.length; mask++) {
  const on = Object.fromEntries(KEYS.map((k, i) => [k, !!(mask & (1 << i))]));
  const f = memberFeatures({ enabledFeatures: { member_app: true, ...on } } as unknown);
  const tag = KEYS.filter((k) => on[k]).join(',') || 'none';
  ok(f.qrCheckin === on.attendance_qr, `qr ${tag}`);
  ok(f.workouts === on.trainer_workouts, `workouts ${tag}`);
  ok(f.logging === (on.trainer_workouts && on.workout_logging), `logging needs workouts ${tag}`);
  ok(f.streaks === on.member_streaks, `streaks ${tag}`);
  ok(f.progress === on.member_progress, `progress ${tag}`);
  ok(f.leaderboard === (on.member_streaks && on.member_leaderboard), `leaderboard needs streaks ${tag}`);
  ok(f.payments === on.payments, `payments ${tag}`);
}

// 2. every member API declares the right gate
const api = (p: string) => fs.readFileSync(path.join(ROOT, 'pages/api/v1/member', p), 'utf8');
const gate: Record<string, string[]> = {
  'attendance/checkin.ts': ['attendance_qr'],
  'workout/index.ts': ['trainer_workouts'],
  'workout/log.ts': ['trainer_workouts', 'workout_logging'],
  'leaderboard.ts': ['member_streaks', 'member_leaderboard'],
  'progress/weight.ts': ['member_progress'],
};
for (const [file, keys] of Object.entries(gate)) {
  const line = api(file).match(/withMemberAuth\(handler,\s*\{[^}]*\}\)/)?.[0] ?? '';
  for (const k of keys) ok(line.includes(`'${k}'`), `${file} gated by ${k}`);
}
// open endpoints must gate inside (service/feature flags)
const svc = fs.readFileSync(path.join(ROOT, 'lib/member-app/service.ts'), 'utf8');
ok(/badges: features\.streaks \? badges : \[\]/.test(svc), 'home: badges only with streaks');
ok(/if \(features\.streaks\)/.test(svc), 'home: streak only with streaks');
ok(/features\.leaderboard \? \(await memberLeaderboard/.test(svc), 'home: rank only with leaderboard');
ok(/features\.workouts && m\.workoutPlans/.test(svc), 'home: next workout only with workouts');
ok(/features\.logging\s*\?\s*db\.workoutLog/.test(svc), 'workout/progress: logs only with logging');
ok(/features\.progress\s*\?\s*db\.memberMeasurement/.test(svc), 'progress: measurements only with progress');
ok(/weightGoalKg: features\.progress/.test(svc), 'progress: weight goal only with progress');
ok(/features\.payments\s*\?\s*db\.payment/.test(svc), 'plans: payments only with payments');
ok(/weeklyGoal !== undefined && !f\.streaks/.test(svc), 'me: weekly goal needs streaks');
ok(/hideFromLeaderboard !== undefined && !f\.leaderboard/.test(svc), 'me: hide-from-ranks needs leaderboard');
ok(/weightGoalKg !== undefined && !f\.progress/.test(svc), 'me: weight goal needs progress');
const auth = fs.readFileSync(path.join(ROOT, 'lib/auth/memberAuth.ts'), 'utf8');
ok(/enabledFeatures\.member_app/.test(auth), 'every member API needs member_app');

// 3. screens hide what the plan doesn't have
const page = (p: string) => fs.readFileSync(path.join(ROOT, 'app/member/(app)', p), 'utf8');
const shell = fs.readFileSync(path.join(ROOT, 'components/member/MemberShell.tsx'), 'utf8');
ok(/f\?\.workouts \?/.test(shell) && /f\?\.leaderboard \?/.test(shell), 'tabs: Workout/Ranks follow plan');
ok(/workout'\) && !f\.workouts/.test(shell) && /ranks'\) && !f\.leaderboard/.test(shell), 'direct URL to a turned-off page goes Home');
ok(/home\.features\.qrCheckin/.test(page('page.tsx')), 'home: scan button follows QR feature');
ok(/home\?\.features\.streaks && <span[^>]*><Flame/.test(page('progress/page.tsx')), 'progress: best streak chip follows streaks');
ok(/home\?\.features\.streaks && home\.badges/.test(page('progress/page.tsx')), 'progress: badges follow streaks');
ok(/v\?\.measurements && <Weight/.test(page('progress/page.tsx')), 'progress: weight follows progress');
ok(/home\?\.features\.logging &&/.test(page('progress/page.tsx')), 'progress: workouts chip follows logging');
ok(/\{pays && \(/.test(page('plans/page.tsx')), 'plans: payments tab follows payments');
ok(/home\?\.features\.streaks &&/.test(page('me/page.tsx')) && /home\?\.features\.leaderboard &&/.test(page('me/page.tsx')), 'me: settings follow plan');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
