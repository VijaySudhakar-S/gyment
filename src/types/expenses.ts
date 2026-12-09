export const EXPENSE_CATEGORIES = ['Rent', 'Salaries', 'Electricity', 'Equipment', 'Maintenance', 'Water', 'Internet', 'Marketing', 'Supplies', 'Other'] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];
export const EXPENSE_METHODS = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'] as const;

export interface ExpenseRow {
  id: string;
  category: string;
  amount: number;
  date: string;
  paidTo: string | null;
  method: string;
  note: string | null;
}

export interface ExpenseMonth {
  month: string; // YYYY-MM
  label: string; // "December 2026"
  items: ExpenseRow[];
  byCategory: { category: string; amount: number }[];
  moneyIn: number;
  moneyOut: number;
  profit: number;
  last: { label: string; moneyIn: number; moneyOut: number; profit: number };
}

export interface ExpensePayload {
  category: string;
  amount: number | string;
  date: string;
  paidTo?: string;
  method?: string;
  note?: string;
}

export interface ProfitPoint {
  label: string;
  moneyIn: number;
  moneyOut: number;
  profit: number;
}
