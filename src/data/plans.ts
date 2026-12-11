import type { PlanConfig, FeatureLimits } from '@/types/plan';
import type { AnalyticsLevel, FeatureKey } from '@/constants/planFeatures';

export interface FeatureConfig {
  key: FeatureKey;
  label: string;
  description: string;
  group: 'Members' | 'Attendance' | 'Payments' | 'Team' | 'Member app' | 'Branding';
  /** Shown when this feature needs another one */
  requires?: FeatureKey[];
}

export const FEATURES_CONFIG: FeatureConfig[] = [
  { key: 'member_management', group: 'Members', label: 'Member management', description: 'Add, edit and search members and their profiles.' },
  { key: 'membership_management', group: 'Members', label: 'Membership management', description: 'Membership plans, custom durations, renewals and expiry alerts.' },
  { key: 'attendance_front_desk', group: 'Attendance', label: 'Front-desk check-in', description: 'Admin or receptionist marks attendance at the desk.' },
  { key: 'attendance_qr', group: 'Attendance', label: 'QR self check-in', description: 'Members scan the gym QR code to mark attendance.', requires: ['member_app'] },
  { key: 'payments', group: 'Payments', label: 'Payments', description: 'Record payments and see full payment history per member.' },
  { key: 'trainers', group: 'Team', label: 'Trainers', description: 'Add trainers and give them logins.' },
  { key: 'trainer_workouts', group: 'Team', label: 'Trainer assignment & workouts', description: 'Assign trainers to members; trainers create workout plans.', requires: ['trainers', 'member_app'] },
  { key: 'member_app', group: 'Member app', label: 'Member app', description: 'Members sign in on their phone: membership, dues, receipts, visits and their trainer.' },
  { key: 'member_streaks', group: 'Member app', label: 'Streaks & badges', description: 'Weekly visit goal, streaks and badges that keep members coming back.', requires: ['member_app'] },
  { key: 'member_progress', group: 'Member app', label: 'Progress tracking', description: 'Members see their body measurements and weight chart.', requires: ['member_app'] },
  { key: 'workout_logging', group: 'Member app', label: 'Workout logging', description: 'Members tick sets and log weights; trainers see their progress.', requires: ['trainer_workouts'] },
  { key: 'member_leaderboard', group: 'Member app', label: 'Leaderboard', description: 'Top streaks this month — members choose to join.', requires: ['member_streaks'] },
  { key: 'custom_branding', group: 'Branding', label: 'Custom branding', description: 'Gym logo and accent colour.' },
];

export const ANALYTICS_LEVEL_INFO: Record<AnalyticsLevel, { label: string; description: string }> = {
  basic: { label: 'Basic', description: 'Dashboard numbers: members, today’s check-ins and collections.' },
  moderate: { label: 'Standard', description: 'Adds revenue, attendance and membership trends, monthly reports and CSV export.' },
  advanced: { label: 'Advanced', description: 'Adds retention & churn, member growth, trainer performance and comparisons.' },
};

export const ALL_FEATURES = FEATURES_CONFIG.map((f) => f.key);

export const FEATURE_DESCRIPTIONS: Record<string, string> = Object.fromEntries(FEATURES_CONFIG.map((f) => [f.key, f.description]));
export const FEATURE_LABELS: Record<string, string> = Object.fromEntries(FEATURES_CONFIG.map((f) => [f.key, f.label]));

export const INITIAL_PLANS: Record<string, PlanConfig> = {};
export const INITIAL_PLAN_FEATURES: Record<string, Record<string, boolean>> = {};
export const INITIAL_FEATURE_LIMITS: Record<string, FeatureLimits> = {};
