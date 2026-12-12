/**
 * Public self signup for gym owners.
 *   GET  → { enabled, trialDays, contact }  (the landing + signup pages use this)
 *   POST { check: 'email', email } → { exists, name }  (step 1: existing login → ask for its password)
 *   POST → creates the owner login + gym on a free trial and signs them in (same shape as /gym/auth/login)
 */
import type { NextApiRequest, NextApiResponse } from 'next';
import LoggerInstance from '@loaders/logger';
import { clientIp } from '@/lib/http/rateLimit';
import { getSignupConfig } from '@/lib/signup/config';
import { getSupportContact } from '@/lib/support/contact';
import { SignupError, checkSignupEmail, selfSignup } from '@/lib/signup/service';


export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    if (req.method === 'GET') {
      const [c, contact] = await Promise.all([getSignupConfig(), getSupportContact()]);
      res.setHeader('Cache-Control', 'no-store');
      return res.status(200).json({ status: true, message: 'ok', data: { enabled: c.enabled, trialDays: c.trialDays, contact } });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ status: false, message: 'Method Not Allowed' });
    }
    if (req.body?.check === 'email') {
      const c = await getSignupConfig();
      if (!c.enabled) throw new SignupError('New sign-ups are paused right now. Please contact us.', null, 403);
      return res.status(200).json({ status: true, message: 'ok', data: await checkSignupEmail(req.body.email, clientIp(req)) });
    }
    const data = await selfSignup(req.body || {}, clientIp(req));
    return res.status(201).json({ status: true, requiresGymSelection: false, message: 'Your gym is ready', data });
  } catch (e: unknown) {
    if (e instanceof SignupError) return res.status(e.http).json({ status: false, message: e.message, field: e.field });
    LoggerInstance.error('Self signup error: %o', (e as Error)?.message || e);
    return res.status(500).json({ status: false, message: 'Could not create your account. Please try again.' });
  }
}
