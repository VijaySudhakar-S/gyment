/** Front-desk check-in screen. */
export type CheckInState = 'ready' | 'in' | 'blocked';

export interface CheckInCandidate {
  id: string;
  name: string;
  memberCode: string;
  phone: string;
  plan: string | null;
  endDate: string | null;
  daysLeft: number | null;
  dues: number;
  state: CheckInState;
  /** Why they can't check in (state = blocked) */
  reason: string | null;
  /** Today's check-in time (state = in) */
  checkedInAt: string | null;
}

export interface TodayCheckIn {
  id: string;
  memberId: string;
  name: string;
  memberCode: string;
  plan: string | null;
  at: string;
  method: 'QR_CODE' | 'MANUAL';
  dues: number;
  /** Plan ends within 7 days */
  endingSoon: boolean;
}

export interface CheckInBoard {
  date: string; // YYYY-MM-DD (India)
  items: TodayCheckIn[];
  stats: { total: number; qr: number; desk: number; yesterday: number; busiestHour: string | null };
  /** Check-ins per hour, 12 AM – 11 PM */
  hours: { hour: number; count: number }[];
}

export interface MissingMember {
  id: string;
  name: string;
  memberCode: string;
  phone: string;
  plan: string | null;
  lastVisit: string | null;
  daysAway: number | null;
}
