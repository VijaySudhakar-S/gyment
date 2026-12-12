/**
 * Is this subscription period a free trial?
 * Decided only by the trial markers — never by a ₹0 price, so a free/waived paid plan
 * (a comp gym) is never shown "free trial" wording.
 * A trial keeps its marker after it moves to PAST_DUE / EXPIRED: the period was created with
 * waivedReason "Free trial" (see newPeriodBilling).
 */
export const TRIAL_WAIVE_REASON = 'Free trial';

export function isTrialPeriod(p: { status?: string | null; waivedReason?: string | null }) {
  return p.status === 'TRIAL' || p.waivedReason === TRIAL_WAIVE_REASON;
}
