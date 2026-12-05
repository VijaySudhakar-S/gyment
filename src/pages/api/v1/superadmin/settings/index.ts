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

const db = adminDB as any;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

class InputError extends Error {
  constructor(message: string, public field?: string, public http = 400) {
    super(message);
  }
}
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** Password rule shared with the UI: 8+ chars, at least one letter and one number. */
export function passwordProblem(pw: string): string | null {
  if (pw.length < 8) return 'Use at least 8 characters.';
  if (pw.length > 72) return 'Use 72 characters or fewer.';
  if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Use at least one letter and one number.';
  return null;
}

async function settingsView(adminId: string) {
  const [me, c, billing] = await Promise.all([
    db.superAdmin.findUnique({ where: { id: adminId }, select: { id: true, name: true, email: true, mobile: true, lastLogin: true, updatedAt: true } }),
    db.platformConfig.findUnique({ where: { key: 'platform' } }),
    getBillingConfig(),
  ]);
  return {
    me: me ? { ...me, lastLogin: me.lastLogin ? new Date(me.lastLogin).toISOString() : null } : null,
    business: {
      platformName: c?.platformName ?? 'Gyment',
      supportEmail: c?.supportEmail ?? '',
      supportPhone: c?.supportPhone ?? '',
    },
    billing,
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
      await db.platformConfig.upsert({ where: { key: 'platform' }, update: data, create: { key: 'platform', ...data } });
      await db.auditLog.create({ data: { type: 'SETTINGS', action: 'Business details updated', details: platformName, actorAdminId: adminId } });
      return res.status(200).json({ status: true, message: 'Business details saved.', data: await settingsView(adminId) });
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
