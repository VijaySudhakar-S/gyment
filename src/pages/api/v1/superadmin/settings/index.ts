/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma types are loose until `prisma generate` is re-run */
import type { NextApiRequest, NextApiResponse } from 'next';
import bcrypt from 'bcryptjs';
import LoggerInstance from '@loaders/logger';
import { adminDB } from '@loaders/prisma';
import { hashPassword } from '@helpers/index';
import { withSuperAdminAuth } from '@helpers/withSuperAdminAuth';
import { actorId } from '@/lib/billing/http';
import { getBillingConfig } from '@/lib/billing/service';
import { normalizePhone } from '@/lib/gyms/validate';
import { passwordProblem } from '@/lib/auth/password';
import { getSignupConfig, trialPlan } from '@/lib/signup/config';

const db = adminDB as any;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

class InputError extends Error {
  constructor(message: string, public field?: string, public http = 400) {
    super(message);
  }
}
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');


async function settingsView(adminId: string) {
  const [me, c, billing, signup, plans] = await Promise.all([
    db.superAdmin.findUnique({ where: { id: adminId }, select: { id: true, name: true, email: true, mobile: true, lastLogin: true, updatedAt: true } }),
    db.platformConfig.findUnique({ where: { key: 'platform' }, select: { platformName: true, supportEmail: true, supportPhone: true } }),
    getBillingConfig(),
    getSignupConfig(),
    db.plan.findMany({ where: { isActive: true }, select: { id: true, name: true, monthlyPrice: true }, orderBy: { monthlyPrice: 'asc' } }),
  ]);
  const usedPlan = await trialPlan(signup.trialPlanId);
  return {
    me: me ? { ...me, lastLogin: me.lastLogin ? new Date(me.lastLogin).toISOString() : null } : null,
    business: {
      platformName: c?.platformName ?? 'Gyment',
      supportEmail: c?.supportEmail ?? '',
      supportPhone: c?.supportPhone ?? '',
    },
    billing,
    signup: {
      enabled: signup.enabled,
      trialDays: signup.trialDays,
      trialPlanId: signup.trialPlanId,
      trialPlanName: usedPlan?.name ?? null,
      plans: plans.map((x: any) => ({ id: x.id, name: x.name })),
    },
  };
}

async function handler(req: NextApiRequest, res: NextApiResponse) {
  const adminId = actorId(req);
  if (!adminId) return res.status(401).json({ status: false, message: 'Unauthorized' });

  try {
    if (req.method === 'GET') {
      return res.status(200).json({ status: true, message: 'Settings fetched', data: await settingsView(adminId) });
    }

    if (req.method !== 'PUT') {
      res.setHeader('Allow', ['GET', 'PUT']);
      return res.status(405).json({ status: false, message: `Method ${req.method} Not Allowed` });
    }

    const { section } = req.body || {};
    const p = (req.body?.payload ?? {}) as Record<string, unknown>;

    /* ── My account (always the signed-in admin; never another admin's id from the body) ── */
    if (section === 'profile') {
      const name = text(p.name);
      if (name.length < 2 || name.length > 80) throw new InputError('Enter your name (2–80 characters).', 'name');
      const email = text(p.email).toLowerCase();
      if (!EMAIL_RE.test(email) || email.length > 160) throw new InputError('Enter a valid email address.', 'email');
      const mobile = normalizePhone(p.mobile);
      if (!mobile) throw new InputError('Enter a valid 10-digit mobile number.', 'mobile');

      const clash = await db.superAdmin.findFirst({ where: { id: { not: adminId }, OR: [{ email }, { mobile }] }, select: { email: true } });
      if (clash) throw new InputError(clash.email === email ? 'Another admin already uses this email.' : 'Another admin already uses this mobile number.', clash.email === email ? 'email' : 'mobile', 409);

      await db.superAdmin.update({ where: { id: adminId }, data: { name, email, mobile } });
      await db.auditLog.create({ data: { type: 'SETTINGS', action: 'Updated own profile', details: `${name} (${email})`, actorAdminId: adminId } });
      return res.status(200).json({ status: true, message: 'Your details were saved.', data: await settingsView(adminId) });
    }

    /* ── Password ── */
    if (section === 'password') {
      const current = typeof p.currentPassword === 'string' ? p.currentPassword : '';
      const next = typeof p.newPassword === 'string' ? p.newPassword : '';
      const confirm = typeof p.confirmPassword === 'string' ? p.confirmPassword : '';
      if (!current) throw new InputError('Enter your current password.', 'currentPassword');
      const problem = passwordProblem(next);
      if (problem) throw new InputError(problem, 'newPassword');
      if (next !== confirm) throw new InputError('The two new passwords don’t match.', 'confirmPassword');

      const admin = await db.superAdmin.findUnique({ where: { id: adminId }, select: { passwordHash: true } });
      if (!admin || !(await bcrypt.compare(current, admin.passwordHash))) throw new InputError('Current password is wrong.', 'currentPassword');
      if (await bcrypt.compare(next, admin.passwordHash)) throw new InputError('New password must be different from the current one.', 'newPassword');

      await db.superAdmin.update({ where: { id: adminId }, data: { passwordHash: await hashPassword(next) } });
      await db.auditLog.create({ data: { type: 'SETTINGS', action: 'Changed own password', actorAdminId: adminId } });
      return res.status(200).json({ status: true, message: 'Password changed.' });
    }

    /* ── Business details (shown on invoices and receipts) ── */
    if (section === 'business') {
      const platformName = text(p.platformName);
      if (platformName.length < 2 || platformName.length > 60) throw new InputError('Enter a business name (2–60 characters).', 'platformName');
      const supportEmail = text(p.supportEmail).toLowerCase();
      if (supportEmail && !EMAIL_RE.test(supportEmail)) throw new InputError('Enter a valid support email.', 'supportEmail');
      const phoneRaw = text(p.supportPhone);
      const supportPhone = phoneRaw ? normalizePhone(phoneRaw) : '';
      if (phoneRaw && !supportPhone) throw new InputError('Enter a valid 10-digit phone number.', 'supportPhone');

      const data = { platformName, supportEmail, supportPhone: supportPhone || '' };
      await db.platformConfig.upsert({ where: { key: 'platform' }, update: data, create: { key: 'platform', ...data }, select: { key: true } });
      await db.auditLog.create({ data: { type: 'SETTINGS', action: 'Business details updated', details: platformName, actorAdminId: adminId } });
      return res.status(200).json({ status: true, message: 'Business details saved.', data: await settingsView(adminId) });
    }

    /* ── Self signup from the landing page ── */
    if (section === 'signup') {
      const enabled = p.enabled !== false;
      const trialDays = Number(p.trialDays);
      if (!Number.isInteger(trialDays) || trialDays < 1 || trialDays > 90) throw new InputError('Trial length must be 1–90 days.', 'trialDays');
      const rawPlan = text(p.trialPlanId);
      const trialPlanId = rawPlan || null;
      if (trialPlanId && !(await db.plan.findFirst({ where: { id: trialPlanId, isActive: true }, select: { id: true } }))) {
        throw new InputError('Choose an active plan.', 'trialPlanId');
      }
      const data = { signupEnabled: enabled, trialDays, trialPlanId };
      try {
        await db.platformConfig.upsert({ where: { key: 'platform' }, update: data, create: { key: 'platform', ...data }, select: { key: true } });
      } catch (e: any) {
        LoggerInstance.error('Signup settings save failed (migration applied?): %o', e?.message || e);
        throw new InputError('Run the latest database migration first, then try again.', undefined, 500);
      }
      await db.auditLog.create({ data: { type: 'SETTINGS', action: 'Self signup settings updated', details: `${enabled ? 'On' : 'Off'} · ${trialDays}-day trial`, actorAdminId: adminId } });
      return res.status(200).json({ status: true, message: 'Sign-up settings saved.', data: await settingsView(adminId) });
    }

    return res.status(400).json({ status: false, message: 'Unknown settings section.' });
  } catch (error: any) {
    if (error instanceof InputError) return res.status(error.http).json({ status: false, message: error.message, field: error.field ?? null });
    if (error?.code === 'P2002') return res.status(409).json({ status: false, message: 'That email or mobile is already in use.' });
    LoggerInstance.error('SuperAdmin settings error: %o', error?.message || error);
    return res.status(500).json({ status: false, message: 'Could not save settings. Please try again.' });
  }
}

export default withSuperAdminAuth(handler);
