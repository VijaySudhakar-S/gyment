/** Gym-wide "who did what" (Settings → Activity). */
export type ActivityGroup = 'all' | 'money' | 'checkin' | 'plan' | 'member';

export interface ActivityLogItem {
  id: string;
  type: string;
  text: string;
  actorName: string | null;
  at: string;
  member: { id: string; name: string; code: string };
}
