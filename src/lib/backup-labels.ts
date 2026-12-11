/** Shared by the server and the browser. No database code here. */
export const TABLE_KEYS = [
  "categories",
  "clients",
  "jobs",
  "recurringRules",
  "expenses",
  "incomes",
  "budgets",
  "goals",
  "goalContributions",
  "debts",
  "debtPayments",
] as const;

export type TableName = (typeof TABLE_KEYS)[number];

/** Row counts per table, for the summary shown after a backup or restore. */
export type Counts = Record<TableName, number>;

export const TABLE_LABELS: Record<TableName, string> = {
  categories: "Categories",
  clients: "Clients",
  jobs: "Jobs",
  recurringRules: "Recurring items",
  expenses: "Expenses",
  incomes: "Income",
  budgets: "Budgets",
  goals: "Savings goals",
  goalContributions: "Goal contributions",
  debts: "Debts",
  debtPayments: "Debt payments",
};

/** A backup older than this is treated as due for a new one. */
export const BACKUP_REMINDER_DAYS = 30;

export function totalRecords(counts: Counts): number {
  return TABLE_KEYS.reduce((n, k) => n + counts[k], 0);
}

/** Password length limits, shared by the server check and the form fields. */
export const PASSWORD_MIN = 10;
export const PASSWORD_MAX = 200;
