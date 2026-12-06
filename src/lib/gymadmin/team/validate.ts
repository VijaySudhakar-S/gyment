/* Input cleaning for team forms. Every function throws TeamError with the field name. */
import { normalizePhone } from '@/lib/gyms/validate';
import { passwordProblem } from '@/lib/auth/password';
import { TeamError } from './http';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

export function cleanName(v: unknown, field = 'name') {
  const s = str(v).replace(/\s+/g, ' ');
  if (s.length < 2 || s.length > 80) throw new TeamError('Enter a name (2–80 characters).', 400, field);
  return s;
}

export function cleanEmail(v: unknown, { required = true, field = 'email' } = {}) {
  const s = str(v).toLowerCase();
  if (!s) {
    if (required) throw new TeamError('Enter an email address.', 400, field);
    return null;
  }
  if (!EMAIL_RE.test(s) || s.length > 160) throw new TeamError('Enter a valid email address.', 400, field);
  return s;
}

export function cleanPhone(v: unknown, field = 'phone') {
  const p = normalizePhone(v);
  if (!p) throw new TeamError('Enter a valid 10-digit mobile number.', 400, field);
  return p;
}

/** Optional free text; '' → null. */
export function cleanText(v: unknown, max: number) {
  if (v === null) return null;
  const s = str(v);
  return s ? s.slice(0, max) : null;
}

export function cleanNewPassword(password: unknown, confirm: unknown) {
  const pw = typeof password === 'string' ? password : '';
  if (!pw) throw new TeamError('Set a password for the new account.', 400, 'password');
  const problem = passwordProblem(pw);
  if (problem) throw new TeamError(problem, 400, 'password');
  if (pw !== confirm) throw new TeamError('The two passwords don’t match.', 400, 'confirmPassword');
  return pw;
}
