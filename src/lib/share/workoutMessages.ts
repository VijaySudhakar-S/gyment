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
export type MessageLang = 'en' | 'ta';

/** Ready-made trainer → member WhatsApp messages, in English or Tamil (Tanglish-free, simple Tamil). */
export function trainerMessages(p: { firstName: string; gymName: string; trainerName: string; awayDays: number | null; planEnds: string | null }, lang: MessageLang = 'en') {
  const sign = ` — ${p.trainerName}`;
  const out: { key: string; label: string; text: string }[] =
    lang === 'ta'
      ? [
          { key: 'miss', label: 'உங்களை மிஸ் பண்றோம்', text: `வணக்கம் ${p.firstName}, ${p.gymName}-ல் உங்களைப் பார்க்கவில்லை${p.awayDays ? ` — ${p.awayDays} நாட்கள் ஆகிவிட்டது` : ''}! இந்த வாரம் ஒரு session-க்கு வாங்க, நான் இருப்பேன்.${sign}` },
          { key: 'plan', label: 'புதிய plan தயார்', text: `வணக்கம் ${p.firstName}, உங்கள் புதிய workout plan ${p.gymName}-ல் தயாராக உள்ளது. Gym-ல் சந்திப்போம், ஆரம்பிக்கலாம்!${sign}` },
          { key: 'great', label: 'சூப்பர் வேலை', text: `வணக்கம் ${p.firstName}, சமீபத்தில் gym-ல் அருமையாக செய்கிறீர்கள் — தொடருங்கள்! 💪${sign}` },
        ]
      : [
          { key: 'miss', label: 'We miss you', text: `Hi ${p.firstName}, we missed you at ${p.gymName}${p.awayDays ? ` — it's been ${p.awayDays} days` : ''}! Come in for a session this week, I'll be there.${sign}` },
          { key: 'plan', label: 'New plan is ready', text: `Hi ${p.firstName}, your new workout plan is ready at ${p.gymName}. See you at the gym and let's start!${sign}` },
          { key: 'great', label: 'Great work', text: `Hi ${p.firstName}, great work in the gym lately — keep it up! 💪${sign}` },
        ];
  if (p.planEnds) {
    out.push(
      lang === 'ta'
        ? { key: 'renew', label: 'Plan விரைவில் முடிகிறது', text: `வணக்கம் ${p.firstName}, உங்கள் ${p.gymName} membership ${p.planEnds} அன்று முடிகிறது. Front desk-ல் renew செய்யுங்கள், தொடர்ந்து பயிற்சி செய்யலாம்!${sign}` }
        : { key: 'renew', label: 'Plan ending soon', text: `Hi ${p.firstName}, your ${p.gymName} membership ends on ${p.planEnds}. Renew at the front desk so we can keep going!${sign}` },
    );
  }
  return out;
}
