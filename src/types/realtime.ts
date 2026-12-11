/** Events pushed to live screens over SSE. Kept tiny: the screen refetches what it shows. */
export type GymLiveEvent =
  | { type: 'checkin'; id: string; memberId: string }
  /** Client-side only: the stream reconnected (e.g. tab came back) — refetch, events may have been missed. */
  | { type: 'resync' };
