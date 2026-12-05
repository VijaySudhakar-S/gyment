/**
 * Super-admin UI constants: labels, colours and status → tone maps.
 * Keep wording here so every page says the same thing.
 */
import type { BadgeTone } from '@/types/superAdminUi';

/** Gym status → badge colour */
export const GYM_STATUS_TONE: Record<string, BadgeTone> = { ACTIVE: 'green', TRIAL: 'blue', SUSPENDED: 'red', INACTIVE: 'gray' };

/** "Needs attention" reason → badge colour (high = money owed / grace) */
export const attentionTone = (reason: string, severity: 'high' | 'medium'): BadgeTone => (severity === 'high' ? 'red' : /trial/i.test(reason) ? 'blue' : 'amber');

/** Segments of the gym status bar (dashboard + reports) */
export const GYM_STATE_SEGMENTS = [
  { key: 'active', label: 'Active', color: '#2fae68', info: 'Paid up and using the app.' },
  { key: 'trial', label: 'On trial', color: '#38bdf8', info: 'Trying the app for free. Not paying yet.' },
  { key: 'grace', label: 'In grace period', color: '#f59e0b', info: 'Plan has ended but they can still log in for a few days. Collect payment before they are suspended.' },
  { key: 'suspended', label: 'Suspended', color: '#ef4444', info: 'Plan ended and grace period is over. They cannot log in until they renew.' },
] as const;

/** Where received money came from */
export const PAYMENT_KIND_LABEL = { NEW: 'New gyms (first payment)', RENEWAL: 'Renewals', UPGRADE: 'Upgrades' } as const;

/** Plain-language explanations used in ⓘ tooltips */
export const HELP = {
  mrr: 'MRR — what all paying gyms are worth per month right now. Yearly plans are counted as 1/12 per month. Trials are not included.',
  outstanding: 'Invoices that are past their due date and not fully paid. Follow up with these gyms first.',
  next30: 'Renewals that fall due in the next 30 days plus invoices not yet due. Overdue money and trials are not counted here.',
  collected: 'Of the invoices raised in this period, how much has been paid. Waived and cancelled invoices are left out.',
  waivedVoided: 'Waived = you chose not to charge the invoice. Voided = a payment entered by mistake and cancelled.',
  netChange: 'Gyms that joined minus gyms that left (suspended or cancelled).',
  renewal: 'Of the plans that ended in this period, how many the gym renewed. Higher is better.',
  trialConversion: 'Of the trials started in this period, how many became paying gyms. Trials still running count as not paid yet.',
  churn: 'Churn — gyms that left, out of those running at the start of the period. Lower is better.',
} as const;
