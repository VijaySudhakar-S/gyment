'use client';

import type { MemberProfile } from '@/types/memberships';

const DAY = 86_400_000;
const istDay = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** Gym admin / front desk member profile. */
export function VisitCalendar({ member, onDay }: { member: MemberProfile; onDay?: (day: string, checkedIn: boolean) => void }) {
  return <CheckInCalendar days={member.visits.days} thisMonth={member.visits.thisMonth} perWeek={member.stats.perWeek} streak={member.stats.streak} onDay={onDay} />;
}

/**
 * Six weeks of check-ins, Monday first. Filled square = came in that day. Click a past day to add or remove a visit (when onDay is given).
 * Shared by the gym app and the trainer app so both look and read the same.
 */
export function CheckInCalendar({ days, thisMonth, perWeek, streak, onDay }: { days: string[]; thisMonth: number; perWeek: number; streak: number; onDay?: (day: string, checkedIn: boolean) => void }) {
  const visited = new Set(days);
  const today = new Date();
  const todayKey = istDay(today);
  // start on the Monday 5 weeks before this week's Monday
  const dow = (new Date(`${todayKey}T12:00:00+05:30`).getUTCDay() + 6) % 7; // 0 = Monday (noon IST is the same calendar day in UTC)
  const thisMonday = new Date(new Date(`${todayKey}T12:00:00+05:30`).getTime() - dow * DAY);
  const start = new Date(thisMonday.getTime() - 35 * DAY);
  const weeks = Array.from({ length: 6 }, (_, w) => Array.from({ length: 7 }, (_, d) => new Date(start.getTime() + (w * 7 + d) * DAY)));
  const count = weeks.flat().filter((d) => visited.has(istDay(d))).length;

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 text-[15px] font-semibold text-gyment-text">Check-ins</h3>
        <span className="text-[13px] text-gyment-muted">{count ? `${count} in the last 6 weeks` : 'None in the last 6 weeks'}</span>
      </div>
      <dl className="m-0 mt-3 grid grid-cols-3 gap-2">
        {[
          ['This month', thisMonth],
          ['Per week', perWeek],
          ['Streak', `${streak} day${streak === 1 ? '' : 's'}`],
        ].map(([k, v]) => (
          <div key={k} className="rounded-xl bg-gyment-text/[0.035] px-3 py-2">
            <dt className="text-[11.5px] text-gyment-muted">{k}</dt>
            <dd className="m-0 text-[17px] font-semibold tabular-nums text-gyment-text">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-3 grid grid-cols-[auto_1fr] gap-x-3">
        <div className="grid grid-rows-6 gap-1.5 text-[11px] text-gyment-muted pt-4.25">
          {weeks.map((w, i) => (
            <span key={i} className="h-5 leading-5">
              {i === 0 || w.some((d) => d.getDate() === 1) ? (w.find((d) => d.getDate() === 1) ?? w[0]).toLocaleDateString('en-IN', { month: 'short', timeZone: 'Asia/Kolkata' }) : ''}
            </span>
          ))}
        </div>
        <div>
          <div className="grid grid-cols-7 gap-1.5 text-[11px] text-gyment-muted text-center mb-1.5">
            {WEEKDAYS.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {weeks.flat().map((d) => {
              const key = istDay(d);
              const future = key > todayKey;
              const on = visited.has(key);
              return (
                <button
                  type="button"
                  key={key}
                  disabled={future || !onDay}
                  onClick={() => onDay?.(key, on)}
                  title={`${d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}${on ? ' — checked in (click to remove)' : future ? '' : ' — click to add a check-in'}`}
                  className={`h-5 rounded-sm p-0 ${future || !onDay ? '' : 'cursor-pointer hover:ring-2 hover:ring-primary/40'} ${future ? 'bg-transparent border border-dashed border-gyment-text/10' : on ? 'bg-primary' : 'bg-gyment-text/6'} ${key === todayKey ? 'ring-2 ring-offset-2 ring-offset-white dark:ring-offset-[#141414] ring-primary/60' : ''}`}
                />
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
