'use client';

import { markJustLoggedIn } from '@/components/pwa/InstallSheet';
import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { App } from 'antd';
import { Building2, CreditCard, Lock, Mail } from 'lucide-react';
import { loginSuperAdmin } from '@/lib/api/superadmin/auth.api';
import { tokenStorage } from '@/lib/auth/tokenStorage';
import { AuthShell, authItem, authStagger, type AuthPanelContent } from '@/components/auth/AuthShell';
import { AuthButton, AuthError, AuthInput, PasswordInput } from '@/components/auth/AuthFields';

const PANEL: AuthPanelContent = {
  title: (
    <>
      Every gym on GYMENT, <span className="text-[#a7f3c5]">managed from one place</span>
    </>
  ),
  subtitle: 'Provision gyms, manage plans and subscriptions, and keep the platform running smoothly.',
  chips: [
    { icon: Building2, label: 'Gyms' },
    { icon: CreditCard, label: 'Subscriptions' },
  ],
};

export default function SuperAdminLoginPage() {
  const router = useRouter();
  const { message } = App.useApp();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'GYMENT — Super Admin Login';
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      setFormError('Please enter both email and password.');
      return;
    }
    setFormError(null);
    setLoading(true);
    try {
      const data = await loginSuperAdmin({ email: cleanEmail, password });
      tokenStorage.setSession({ token: data.token, refreshToken: data.refreshtoken, user: data.user });
      markJustLoggedIn();
      message.success(data.user.name ? `Welcome back, ${data.user.name}!` : 'Welcome back!');
      router.push('/super-admin');
    } catch (err: any) {
      setFormError(err?.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell panel={PANEL}>
      <motion.div variants={authStagger} initial="hidden" animate="show">
        <motion.div variants={authItem} className="text-center mb-7 sm:mb-8 lg:[@media(max-height:760px)]:mb-6">
          <h1 className="text-[28px] sm:text-[34px] font-extrabold tracking-[-0.03em] text-gyment-text dark:text-white">
            Welcome Back
          </h1>
          <p className="mt-1.5 text-[14.5px] text-gyment-muted dark:text-stone-400">
            Please log in to the platform console
          </p>
        </motion.div>

        <motion.div variants={authItem}>
          <AuthError message={formError} />
        </motion.div>

        <form onSubmit={handleLogin} noValidate className="space-y-4">
          <motion.div variants={authItem}>
            <AuthInput
              label="Email address"
              icon={Mail}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              invalid={!!formError && !email.trim()}
              required
            />
          </motion.div>

          <motion.div variants={authItem}>
            <PasswordInput
              label="Password"
              icon={Lock}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              invalid={!!formError && !password}
              required
            />
          </motion.div>

          <motion.div variants={authItem} className="pt-2">
            <AuthButton type="submit" loading={loading}>
              Login
            </AuthButton>
          </motion.div>
        </form>

      </motion.div>
    </AuthShell>
  );
}
