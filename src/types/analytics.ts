export type RangeKey = 'THIS_MONTH' | 'LAST_MONTH' | 'LAST_3' | 'LIFETIME' | 'CUSTOM';

/** Server-side resolved period (Dates, IST boundaries). */
export interface RangeWindow {
  from: Date; // inclusive
  to: Date; // exclusive
  label: string;
}

export interface ResolvedRange {
  key: RangeKey;
  current: RangeWindow;
  previous: RangeWindow | null;
  /** Chart buckets: days for a single month, months otherwise */
  bucket: 'day' | 'month';
}

export interface RangeParams {
  range: RangeKey;
  from?: string; // YYYY-MM (custom)
  to?: string;
}

export interface RangeInfo {
  key: RangeKey;
  current: { from: string; to: string; label: string };
  previous: { from: string; to: string; label: string } | null;
  bucket: 'day' | 'month';
}

export interface Compared<T = number> {
  value: T;
  previous: T | null;
  change: number | null;
  higherIsBetter?: boolean;
}

export interface RevenueAnalytics {
  range: RangeInfo;
  kpis: {
    received: Compared;
    billed: Compared;
    collectionRate: Compared<number | null>;
    payments: Compared;
    payingGyms: Compared;
    waived: Compared;
    voided: Compared;
  };
  mix: {
    byKind: { NEW: number; RENEWAL: number; UPGRADE: number };
    byKindPrevious: { NEW: number; RENEWAL: number; UPGRADE: number } | null;
    byMethod: { method: string; amount: number }[];
    byPlan: { name: string; amount: number }[];
  };
  topGyms: { gymId: string; name: string; code: string; amount: number; payments: number }[];
  recentPayments: { id: string; receiptNo: string; amount: number; method: string; paidAt: string; gym: string; gymId: string | null; plan: string }[];
  trend: { label: string; received: number; previous: number | null }[];
  snapshot: {
    mrr: number;
    arr: number;
    payingGyms: number;
    arpg: number;
    outstanding: number;
    collectedAllTime: number;
    planBreakdown: { planId: string; planName: string; price: number; activeGymsCount: number; monthlyRevenue: number }[];
  };
  projection: {
    windowDays: number;
    expected: number;
    expectedRenewals: number;
    pendingInvoices: number;
    atRisk: number;
    trialPotential: number;
    renewals: { gymId: string; gym: string; code: string; plan: string; cycle: string; endsOn: string; amount: number }[];
    pending: { gymId: string; gym: string; code: string; invoiceNo: string | null; amount: number; dueOn: string; inGrace: boolean }[];
    overdue: { gymId: string; gym: string; code: string; invoiceNo: string | null; amount: number; dueOn: string; inGrace: boolean }[];
    trials: { gymId: string; gym: string; code: string; plan: string; endsOn: string; amount: number }[];
  };
}

export interface GymBrief {
  gymId: string;
  name: string;
  code: string;
  city: string | null;
  createdAt: string;
  plan: string | null;
  status: string;
}

export interface GymAnalytics {
  range: RangeInfo;
  state: { total: number; active: number; trial: number; grace: number; suspended: number; noPlan: number };
  kpis: {
    newGyms: Compared;
    lostGyms: Compared;
    netGrowth: Compared;
    churnRate: Compared<number | null>;
    trialsStarted: Compared;
    trialConversion: Compared<number | null>;
    renewalRate: Compared<number | null>;
  };
  detail: { trialsConverted: number; renewalsDue: number; renewed: number; runningAtStart: number };
  trend: { label: string; newGyms: number; lostGyms: number; totalGyms: number }[];
  planMix: { plan: string; gyms: number }[];
  cycleMix: { MONTHLY: number; YEARLY: number };
  cities: { city: string; count: number }[];
  atRisk: { gymId: string; name: string; code: string; plan: string | null; reason: string; severity: 'high' | 'medium' }[];
  newGyms: GymBrief[];
  lostGyms: GymBrief[];
}
