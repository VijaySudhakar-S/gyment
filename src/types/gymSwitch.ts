/** A gym this login belongs to (profile menu → Switch gym). */
export interface MyGym {
  gymId: string;
  name: string;
  place: string;
  role: 'GYM_ADMIN' | 'RECEPTIONIST' | 'TRAINER' | string;
  current: boolean;
  /** false when paused / inactive / no current subscription */
  canOpen: boolean;
  status: 'Active' | 'Trial' | 'Paused' | 'Inactive';
  planName: string | null;
}
