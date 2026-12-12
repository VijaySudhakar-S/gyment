/**
 * UI-only types for the super-admin portal (tabs, filters, form error maps, small view models).
 * Domain/API shapes live in the domain files (billing.ts, subscription.ts, gym.ts …).
 */
import type React from 'react';

export type NotifStatusFilter = 'all' | 'unread';

export type NotifCategoryFilter = 'all' | 'billing' | 'gyms';

export type ReportsGymTab = 'new' | 'lost' | 'plan' | 'city';

export type RevenueBreakdownTab = 'type' | 'method' | 'plan' | 'gyms';

export type CollectRow = { id: string; gymId: string; name: string; badge: string; tone: BadgeTone; when: string; amount: number; order: number };

export type SettingsTab = 'account' | 'password' | 'billing' | 'business' | 'signup';

export type FieldErrors = Record<string, string>;

export type NowItem = { label: string; value: React.ReactNode; caption?: React.ReactNode; info?: string; tone?: 'danger' | 'good' };

export type BadgeTone = 'red' | 'amber' | 'blue' | 'green' | 'gray';

export type AddGymStep = 0 | 1 | 2;

export type AddGymMode = 'PAID' | 'TRIAL';

export type AddGymErrors = Partial<Record<string, string>>;

export type RenewMode = 'RENEW' | 'UPGRADE';

export type RenewFormErrors = Partial<Record<'plan' | 'start' | 'price' | 'amount' | 'reference' | 'paidAt', string>>;

export type OwnerPasswordMode = 'generate' | 'set';
