export interface SignupConfig {
  enabled: boolean;
  trialDays: number;
  trialPlanId: string | null;
  supportPhone: string;
  platformName: string;
}

/** What the public signup page needs to know. */
export interface PublicSignupInfo {
  enabled: boolean;
  trialDays: number;
  /** Gyment team contact (also used on login when a trial/plan has ended) */
  contact?: import('./support').SupportContact;
}

export interface SignupRequest {
  /** new accounts only (an existing login keeps its own name and mobile) */
  name?: string;
  phone?: string;
  email: string;
  password: string;
  /** new accounts only */
  confirmPassword?: string;
  gymName: string;
  city: string;
  location?: string;
  /** partner (dealer) code from the ?ref= link, optional */
  ref?: string;
  /** honeypot — real people never fill this */
  website?: string;
}


export interface SignupEmailCheck {
  exists: boolean;
  /** first name of the existing account, for "Welcome back, Vijay" */
  name: string | null;
}
