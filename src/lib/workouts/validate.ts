/** Validation shared by the workout endpoints. Throws Error with statusCode 400. */
export interface WorkoutExercise {
  day: string;
  name: string;
  sets: number | null;
  reps: string;
  weight: string;
  restSec: number | null;
  notes: string;
}

function bad(message: string): never {
  const e: any = new Error(message);
  e.statusCode = 400;
  throw e;
}

const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);
const int = (v: unknown, max: number, label: string) => {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > max) bad(`${label} must be a whole number up to ${max}`);
  return n;
};

export function parseWorkoutBody(body: any, partial = false) {
  const out: { title?: string; notes?: string | null; exercises?: WorkoutExercise[]; isActive?: boolean } = {};

  if (!partial || body?.title !== undefined) {
    const title = str(body?.title, 80);
    if (!title) bad('Give the workout plan a title');
    out.title = title;
  }
  if (body?.notes !== undefined) out.notes = str(body.notes, 1000) || null;
  if (body?.isActive !== undefined) out.isActive = Boolean(body.isActive);

  if (!partial || body?.exercises !== undefined) {
    const list = Array.isArray(body?.exercises) ? body.exercises : [];
    if (list.length === 0) bad('Add at least one exercise');
    if (list.length > 60) bad('A plan can have at most 60 exercises');
    out.exercises = list.map((e: any, i: number) => {
      const name = str(e?.name, 80);
      if (!name) bad(`Exercise ${i + 1} needs a name`);
      return {
        day: str(e?.day, 20),
        name,
        sets: int(e?.sets, 100, 'Sets'),
        reps: str(e?.reps, 20),
        weight: str(e?.weight, 20),
        restSec: int(e?.restSec, 1800, 'Rest'),
        notes: str(e?.notes, 200),
      };
    });
  }
  return out;
}
