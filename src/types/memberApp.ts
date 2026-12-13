/** Member app: types shared by the API and the screens. */

export interface MemberGymChoice {
  gymId: string;
  name: string;
  place: string;
}

export interface MemberSession {
  token: string;
  refreshToken: string;
  member: { id: string; firstName: string; name: string; gymId: string; gymName: string };
}

export type MemberLoginResult =
  | { requiresGymSelection: false; session: MemberSession }
  | { requiresGymSelection: true; gyms: MemberGymChoice[] };

/** What an invite link screen needs to know. */
export interface MemberInviteInfo {
  firstName: string;
  gymName: string;
  /** 'new' = first PIN · 'existing' = already uses Gyment at another gym · 'reset' = new PIN for this gym */
  mode: 'new' | 'existing' | 'reset';
}

export type MembershipStateM = 'active' | 'ending' | 'expired' | 'frozen' | 'none';

export interface MemberFeatures {
  qrCheckin: boolean;
  workouts: boolean;
  logging: boolean;
  streaks: boolean;
  progress: boolean;
  leaderboard: boolean;
  payments: boolean;
}

export interface MemberHome {
  firstName: string;
  gym: { name: string; phone: string | null; address: string | null };
  features: MemberFeatures;
  membership: { state: MembershipStateM; planName: string | null; endsOn: string | null; daysLeft: number | null; due: number };
  today: { checkedIn: boolean; at: string | null };
  /** weekDays: this week's (Mon→Sun) visited days as YYYY-MM-DD */
  streak: { current: number; best: number; weekDone: number; weeklyGoal: number; weekStart: string; weekDays: string[] } | null;
  memberCode: string;
  /** check-in days this month, last 5 check-ins, and leaderboard rank (when on) */
  month: { visits: number; rank: number | null };
  recent: string[];
  nextWorkout: { title: string; day: string; count: number } | null;
  gymsCount: number;
  badges: MemberBadge[];
}

export interface MemberBadge {
  key: 'first_visit' | 'streak_7' | 'visits_30';
  title: string;
  hint: string;
  earned: boolean;
  earnedOn: string | null;
  progress: number;
  target: number;
}

export interface MemberExercise {
  key: string;
  day: string;
  name: string;
  sets: number | null;
  reps: string;
  weight: string;
  restSec: number | null;
  notes: string;
}

export interface MemberLogEntry {
  id: string;
  exercise: string;
  sets: number;
  reps: string | null;
  weight: string | null;
}

export interface MemberWorkoutView {
  plans: { id: string; title: string; notes: string | null; trainerName: string | null; updatedAt: string; exercises: MemberExercise[] }[];
  today: string;
  todayDay: string;
  /** today's logged exercises (logging feature) */
  logged: MemberLogEntry[] | null;
  history: { day: string; items: MemberLogEntry[] }[] | null;
}

export interface MemberProgressView {
  month: string;
  visitDays: string[];
  trend: { month: string; label: string; days: number }[];
  summary: { visits: number; workouts: number; bestStreak: number };
  weightGoalKg: number | null;
  measurements: { id: string; date: string; weightKg: number | null; bodyFat: number | null; waistCm: number | null; byMe: boolean }[] | null;
}

export interface MemberLeaderRow {
  rank: number;
  name: string;
  days: number;
  me: boolean;
}

export interface MemberLeaderboard {
  month: string;
  top: MemberLeaderRow[];
  me: MemberLeaderRow | null;
  hidden: boolean;
}

export interface MemberMe {
  name: string;
  firstName: string;
  phone: string;
  memberCode: string;
  joinedOn: string;
  goal: string | null;
  healthNotes: string | null;
  weeklyGoal: number;
  hideFromLeaderboard: boolean;
  gym: { name: string; phone: string | null; address: string | null };
  gyms: { gymId: string; name: string; place: string; current: boolean }[];
  /** opening hours (HH:mm), weekly closed days (0 = Sunday) and upcoming holidays */
  timings: { open: string; close: string; weeklyOff: number[]; holidays: GymHoliday[] };
}

export interface GymHoliday {
  date: string;
  name: string;
}

/** Gym side: a member's app status (member profile → Member app). */
export interface MemberAppStatus {
  state: 'not_invited' | 'invited' | 'active' | 'off';
  invitedAt: string | null;
  joinedAt: string | null;
  lastSeenAt: string | null;
}

export interface MemberAppInvite {
  token: string;
  expiresAt: string;
  phone: string;
  firstName: string;
}

/** Member app → Plans: every membership period and payment. */
export interface MemberPlanPeriod {
  id: string;
  planName: string;
  start: string;
  end: string;
  state: 'current' | 'upcoming' | 'ended' | 'cancelled';
  total: number;
  discount: number;
  paid: number;
  due: number;
  frozenDays: number;
}

export interface MemberPayment {
  id: string;
  date: string;
  amount: number;
  method: string;
  invoice: string;
  planName: string | null;
}

export interface MemberPlans {
  periods: MemberPlanPeriod[];
  payments: MemberPayment[];
  totals: { paid: number; due: number; since: string | null };
}

/** Forgot PIN: a gym this mobile belongs to, and its WhatsApp number. */
export interface MemberPinHelp {
  gymId: string;
  name: string;
  place: string;
  whatsapp: string | null;
}
