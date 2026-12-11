/** Ready-made WhatsApp texts for trainers (free click-to-chat links, no paid APIs). */
import type { TrainerWorkoutExercise } from '@/types/trainer';
import { waNumber } from './memberMessages';

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const rest = (s: number | null) => (!s ? '' : s < 60 ? `${s}s rest` : `${Math.round((s / 60) * 10) / 10} min rest`);

/** WhatsApp link to this number — or, with no number, WhatsApp's own "choose a chat" screen. */
export function waTo(phone: string | null, text: string) {
  return `https://wa.me/${phone ? waNumber(phone) : ''}?text=${encodeURIComponent(text)}`;
}

/** The plan as a neat WhatsApp message, grouped by day. */
export function workoutPlanText(p: { firstName: string; gymName: string; trainerName?: string | null; title: string; notes: string | null; exercises: TrainerWorkoutExercise[] }) {
  const byDay = new Map<string, TrainerWorkoutExercise[]>();
  for (const x of p.exercises) {
    const d = x.day || 'Any day';
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d)!.push(x);
  }
  const days = [...byDay.keys()].sort((a, b) => ((DAY_ORDER.indexOf(a) + 99) % 99) - ((DAY_ORDER.indexOf(b) + 99) % 99));
  const lines = [`Hi ${p.firstName} 💪`, `Your workout plan from ${p.gymName}: *${p.title}*`, ''];
  for (const d of days) {
    lines.push(`*${d}*`);
    for (const x of byDay.get(d)!) {
      const how = [x.sets && x.reps ? `${x.sets} × ${x.reps}` : x.reps, x.weight ? `${x.weight}${/^\d+(\.\d+)?$/.test(x.weight) ? ' kg' : ''}` : '', rest(x.restSec)].filter(Boolean).join(' · ');
      lines.push(`• ${x.name}${how ? ` — ${how}` : ''}${x.notes ? ` (${x.notes})` : ''}`);
    }
    lines.push('');
  }
  if (p.notes) lines.push(p.notes, '');
  lines.push(p.trainerName ? `— ${p.trainerName}` : `— ${p.gymName}`);
  return lines.join('\n');
}

/** Short ready messages a trainer can send in one tap. */
export function trainerMessages(p: { firstName: string; gymName: string; trainerName: string; awayDays: number | null; planEnds: string | null }) {
  const out: { key: string; label: string; text: string }[] = [
    { key: 'miss', label: 'We miss you', text: `Hi ${p.firstName}, we missed you at ${p.gymName}${p.awayDays ? ` — it's been ${p.awayDays} days` : ''}! Come in for a session this week, I'll be there. — ${p.trainerName}` },
    { key: 'plan', label: 'New plan is ready', text: `Hi ${p.firstName}, your new workout plan is ready at ${p.gymName}. See you at the gym and let's start! — ${p.trainerName}` },
    { key: 'great', label: 'Great work', text: `Hi ${p.firstName}, great work in the gym lately — keep it up! 💪 — ${p.trainerName}` },
  ];
  if (p.planEnds) out.push({ key: 'renew', label: 'Plan ending soon', text: `Hi ${p.firstName}, your ${p.gymName} membership ends on ${p.planEnds}. Renew at the front desk so we can keep going! — ${p.trainerName}` });
  return out;
}
