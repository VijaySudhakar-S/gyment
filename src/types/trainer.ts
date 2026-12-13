/** Trainer app (role TRAINER) — API shapes shared by server and UI. */

/** What the gym's plan turns on in the trainer app. */
export interface TrainerFeatures {
  /** plan: trainer_workouts — assigned members, member details, coach notes, workout plans */
  workouts: boolean;
  /** plan: member_progress — body measurements & weight chart */
  progress: boolean;
  /** plan: custom_branding — gym logo in the app */
  branding: boolean;
  /** plan: member_streaks — check-in streaks */
  streaks: boolean;
  /** plan: workout_logging — what members logged in their app */
  logging: boolean;
  /** plan: member_leaderboard — top members this month */
  leaderboard: boolean;
}

export interface TrainerMe {
  trainer: {
    id: string;
    name: string;
    phone: string;
    email: string | null;
    specialization: string | null;
    bio: string | null;
    status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE';
    assignedMembers: number;
  };
  gym: { id: string; name: string; logo: string | null };
  planName: string;
  features: TrainerFeatures;
  /** What the gym owner allows trainers to do (Settings → Staff permissions). */
  can: { checkIn: boolean; seePhone: boolean; editHealth: boolean };
  /** a gym admin using the trainer app (they also coach) */
  asAdmin: boolean;
}

export type MembershipState = 'active' | 'expiring' | 'expired' | 'frozen' | 'none';

/** A member as a trainer sees them: no phone numbers, dues or payments. */
export interface TrainerMemberLite {
  id: string;
  name: string;
  memberCode: string;
  avatar: string | null;
  membership: MembershipState;
  planEnds: string | null; // ISO
  mine: boolean; // assigned to this trainer
}

export interface TrainerFloorItem extends TrainerMemberLite {
  checkInAt: string; // ISO
}

export interface TrainerFloor {
  date: string; // YYYY-MM-DD (India)
  total: number;
  mineCount: number;
  items: TrainerFloorItem[];
}

export interface TrainerMemberRow extends TrainerMemberLite {
  goal: string | null;
  lastVisit: string | null; // ISO
  visits30: number;
  activeWorkouts: number;
}

export interface TrainerMemberList {
  items: TrainerMemberRow[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  counts: { all: number; noWorkout: number; notComing: number };
  /** the gym's "Not coming" rule, in days (Settings → Rules) */
  awayDays: number;
}

export interface TrainerNote {
  id: string;
  body: string;
  authorName: string | null;
  createdAt: string;
  mine: boolean;
}

export interface TrainerMeasurement {
  id: string;
  date: string;
  weightKg: number | null;
  bodyFat: number | null;
  chestCm: number | null;
  waistCm: number | null;
  hipsCm: number | null;
  armsCm: number | null;
  note: string | null;
  /** the member added it in their app */
  byMember?: boolean;
}

export interface TrainerWorkoutExercise {
  day: string;
  name: string;
  sets: number | null;
  reps: string;
  weight: string;
  restSec: number | null;
  notes: string;
}

export interface TrainerWorkout {
  id: string;
  title: string;
  notes: string | null;
  exercises: TrainerWorkoutExercise[];
  isActive: boolean;
  trainerName: string | null;
  updatedAt: string;
}

export interface TrainerMemberDetail extends TrainerMemberRow {
  checkedInToday: boolean;
  /** null unless the gym owner lets trainers see phone numbers */
  phone: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  gender: string;
  age: number | null;
  joinedDate: string;
  planName: string | null;
  medicalNotes: string | null;
  visitDays: string[]; // YYYY-MM-DD (India), last 90 days
  /** same numbers as the gym app's Check-ins card */
  checkIns: { thisMonth: number; perWeek: number; streak: number };
  notes: TrainerNote[];
  measurements: TrainerMeasurement[] | null; // null = not in plan
  workouts: TrainerWorkout[];
  /** workout_logging: last 30 days of what the member logged (null = not in plan) */
  logs: TrainerLogDay[] | null;
}

export interface TrainerWorkoutPayload {
  title: string;
  notes?: string | null;
  exercises: TrainerWorkoutExercise[];
  isActive?: boolean;
}

export interface TrainerMeasurementPayload {
  date?: string;
  weightKg?: number | string | null;
  bodyFat?: number | string | null;
  chestCm?: number | string | null;
  waistCm?: number | string | null;
  hipsCm?: number | string | null;
  armsCm?: number | string | null;
  note?: string | null;
}

/** A shared workout template (any trainer in the gym can use it). */
export interface TrainerTemplate {
  id: string;
  title: string;
  notes: string | null;
  exercises: TrainerWorkoutExercise[];
  createdBy: string | null;
  mine: boolean;
  /** the trainer who made it, or the gym admin */
  canEdit: boolean;
  updatedAt: string;
}

export interface TrainerTemplateList {
  items: TrainerTemplate[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** PATCH /trainer/members/:id — goal (always) and health notes (owner permission). */
export interface TrainerMemberPatch {
  goal?: string | null;
  medicalNotes?: string | null;
}

/** Template endpoints — the trainer app and the gym admin each have their own; the UI works with either. */
export interface TemplateApi {
  list: (params: { page?: number; pageSize?: number; search?: string }) => Promise<TrainerTemplateList>;
  create: (p: TrainerWorkoutPayload) => Promise<TrainerTemplate>;
  update: (id: string, p: TrainerWorkoutPayload) => Promise<TrainerTemplate>;
  remove: (id: string) => Promise<unknown>;
}

/** One day of a member's logged exercises (written from the member app). */
export interface TrainerLogDay {
  day: string; // YYYY-MM-DD
  items: { exercise: string; sets: number; reps: string | null; weight: string | null; note: string | null }[];
}

/** member_leaderboard: my members with the most check-in days this month. */
export interface TrainerLeaderRow {
  id: string;
  name: string;
  memberCode: string;
  avatar: string | null;
  days: number;
}
