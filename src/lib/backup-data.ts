import { z } from "zod";
import { prisma } from "@/lib/db";
import { BackupFileError } from "@/lib/backup-crypto";
import { TABLE_LABELS, type Counts, type TableName } from "@/lib/backup-labels";
import {
  DebtKind,
  Frequency,
  JobCostKind,
  JobStatus,
  PaymentKind,
  PaymentMethod,
  RecurringKind,
  WorkMode,
} from "@prisma/client";

export const BACKUP_FORMAT = "expense-tracker-backup";
export const BACKUP_VERSION = 1;
/** Upper bound per table, so a crafted file cannot run the restore for too long. */
const MAX_ROWS = 50_000;

const id = z.string().uuid();
const money = z.number().int().min(0).max(1_000_000_000_000);
const currency = z.string().regex(/^[A-Z]{3}$/);
const dateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).transform((s) => new Date(`${s}T00:00:00.000Z`));
const dateOnlyOpt = dateOnly.nullable();
const dateTimeOpt = z.string().datetime().transform((s) => new Date(s)).nullable();
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).nullable();
const text = (max: number) => z.string().max(max);
const textOpt = (max: number) => z.string().max(max).nullable();

const categoryRow = z.object({ id, name: text(40).min(1), color: z.number().int().min(0).max(2_147_483_647) });
const clientRow = z.object({
  id,
  name: text(80).min(1),
  phone: textOpt(20),
  email: textOpt(254),
  city: textOpt(80),
  address: textOpt(200),
  source: textOpt(60),
  notes: textOpt(1000),
  archived: z.boolean(),
});
const jobRow = z.object({
  id,
  clientId: id,
  title: text(100).min(1),
  serviceType: textOpt(60),
  eventDate: dateOnly,
  startTime: hhmm,
  endTime: hhmm,
  location: textOpt(200),
  status: z.nativeEnum(JobStatus),
  agreedAmountMinor: money,
  currency,
  notes: textOpt(1000),
});
const recurringRow = z.object({
  id,
  kind: z.nativeEnum(RecurringKind),
  amountMinor: money,
  currency,
  label: text(80).min(1),
  note: textOpt(500),
  categoryId: id.nullable(),
  frequency: z.nativeEnum(Frequency),
  anchorDay: z.number().int().min(1).max(31),
  startDate: dateOnly,
  endDate: dateOnlyOpt,
  nextDue: dateOnly,
  active: z.boolean(),
  lastRunAt: dateTimeOpt,
});
const expenseRow = z.object({
  id,
  categoryId: id.nullable(),
  recurringRuleId: id.nullable(),
  paymentMethod: z.nativeEnum(PaymentMethod).nullable(),
  reconciled: z.boolean(),
  jobId: id.nullable(),
  costKind: z.nativeEnum(JobCostKind).nullable(),
  payee: textOpt(80),
  clientRef: textOpt(36),
  amountMinor: money,
  currency,
  description: text(120).min(1),
  note: textOpt(500),
  spentOn: dateOnly,
});
const incomeRow = z.object({
  id,
  amountMinor: money,
  currency,
  source: text(80).min(1),
  note: textOpt(500),
  receivedOn: dateOnly,
  recurringRuleId: id.nullable(),
  clientRef: textOpt(36),
  jobId: id.nullable(),
  paymentKind: z.nativeEnum(PaymentKind).nullable(),
});
const budgetRow = z.object({ id, categoryId: id, amountMinor: money, currency });
const goalRow = z.object({ id, name: text(80).min(1), targetMinor: money, currency, targetDate: dateOnlyOpt });
const goalContributionRow = z.object({ id, goalId: id, amountMinor: money, contributedOn: dateOnly });
const debtRow = z.object({
  id,
  name: text(80).min(1),
  kind: z.nativeEnum(DebtKind),
  currency,
  originalMinor: money,
  aprBp: z.number().int().min(0).max(100_000),
  minPaymentMinor: money,
  startDate: dateOnly,
});
const debtPaymentRow = z.object({
  id,
  debtId: id,
  paidOn: dateOnly,
  amountMinor: money,
  interestOverrideMinor: money.nullable(),
  note: textOpt(200),
});
const preferences = z.object({
  currency,
  country: z.string().length(2).nullable(),
  timezone: textOpt(64),
  workMode: z.nativeEnum(WorkMode),
  notifyBudget: z.boolean(),
  notifyRenewals: z.boolean(),
  notifyJobs: z.boolean(),
});

const list = <T extends z.ZodTypeAny>(row: T) => z.array(row).max(MAX_ROWS);

export const backupSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.literal(BACKUP_VERSION),
  createdAt: z.string(),
  preferences,
  tables: z.object({
    categories: list(categoryRow),
    clients: list(clientRow),
    jobs: list(jobRow),
    recurringRules: list(recurringRow),
    expenses: list(expenseRow),
    incomes: list(incomeRow),
    budgets: list(budgetRow),
    goals: list(goalRow),
    goalContributions: list(goalContributionRow),
    debts: list(debtRow),
    debtPayments: list(debtPaymentRow),
  }),
});

/** The file as written: dates are YYYY-MM-DD strings or ISO datetimes. */
export type BackupFile = z.input<typeof backupSchema>;
/** The file after parsing: dates are Date objects, ready for Prisma. */
export type BackupPayload = z.output<typeof backupSchema>;
export type { TableName, Counts } from "@/lib/backup-labels";
export { TABLE_LABELS } from "@/lib/backup-labels";

export function countsOf(tables: Record<string, unknown[]>): Counts {
  return Object.fromEntries(Object.entries(tables).map(([k, v]) => [k, v.length])) as Counts;
}

/** Every reference must point at a row in the same file, and ids must be unique per table. */
function checkReferences(t: BackupPayload["tables"]) {
  const ids = (rows: { id: string }[]) => {
    const s = new Set(rows.map((r) => r.id));
    if (s.size !== rows.length) throw new BackupFileError("The backup has duplicate records.");
    return s;
  };
  const cats = ids(t.categories);
  const clients = ids(t.clients);
  const jobs = ids(t.jobs);
  const rules = ids(t.recurringRules);
  const goals = ids(t.goals);
  const debts = ids(t.debts);
  ids(t.expenses);
  ids(t.incomes);
  ids(t.budgets);
  ids(t.goalContributions);
  ids(t.debtPayments);
  const need = (set: Set<string>, value: string | null, what: string) => {
    if (value !== null && !set.has(value)) throw new BackupFileError(`The backup is incomplete: a ${what} is missing.`);
  };
  t.jobs.forEach((r) => need(clients, r.clientId, "client"));
  t.recurringRules.forEach((r) => need(cats, r.categoryId, "category"));
  t.expenses.forEach((r) => {
    need(cats, r.categoryId, "category");
    need(rules, r.recurringRuleId, "recurring item");
    need(jobs, r.jobId, "job");
  });
  t.incomes.forEach((r) => {
    need(rules, r.recurringRuleId, "recurring item");
    need(jobs, r.jobId, "job");
  });
  t.budgets.forEach((r) => need(cats, r.categoryId, "category"));
  t.goalContributions.forEach((r) => need(goals, r.goalId, "savings goal"));
  t.debtPayments.forEach((r) => need(debts, r.debtId, "debt"));
}

const CHUNK = 500;
async function inChunks<T>(rows: T[], write: (chunk: T[]) => Promise<unknown>) {
  for (let i = 0; i < rows.length; i += CHUNK) await write(rows.slice(i, i + CHUNK));
}

/** Reads every backed-up table for one user and returns the plain payload (no password, no sessions, no tokens). */
export async function buildBackup(userId: string, now: Date): Promise<BackupFile> {
  const [user, categories, clients, jobs, recurringRules, expenses, incomes, budgets, goals, goalContributions, debts, debtPayments] =
    await Promise.all([
      prisma.user.findUniqueOrThrow({
        where: { id: userId },
        select: { currency: true, country: true, timezone: true, workMode: true, notifyBudget: true, notifyRenewals: true, notifyJobs: true },
      }),
      prisma.category.findMany({ where: { userId }, select: { id: true, name: true, color: true } }),
      prisma.client.findMany({
        where: { userId },
        select: { id: true, name: true, phone: true, email: true, city: true, address: true, source: true, notes: true, archived: true },
      }),
      prisma.job.findMany({
        where: { userId },
        select: { id: true, clientId: true, title: true, serviceType: true, eventDate: true, startTime: true, endTime: true, location: true, status: true, agreedAmountMinor: true, currency: true, notes: true },
      }),
      prisma.recurringRule.findMany({
        where: { userId },
        select: { id: true, kind: true, amountMinor: true, currency: true, label: true, note: true, categoryId: true, frequency: true, anchorDay: true, startDate: true, endDate: true, nextDue: true, active: true, lastRunAt: true },
      }),
      prisma.expense.findMany({
        where: { userId },
        select: { id: true, categoryId: true, recurringRuleId: true, paymentMethod: true, reconciled: true, jobId: true, costKind: true, payee: true, clientRef: true, amountMinor: true, currency: true, description: true, note: true, spentOn: true },
      }),
      prisma.income.findMany({
        where: { userId },
        select: { id: true, amountMinor: true, currency: true, source: true, note: true, receivedOn: true, recurringRuleId: true, clientRef: true, jobId: true, paymentKind: true },
      }),
      prisma.budget.findMany({ where: { userId }, select: { id: true, categoryId: true, amountMinor: true, currency: true } }),
      prisma.savingsGoal.findMany({ where: { userId }, select: { id: true, name: true, targetMinor: true, currency: true, targetDate: true } }),
      prisma.goalContribution.findMany({ where: { userId }, select: { id: true, goalId: true, amountMinor: true, contributedOn: true } }),
      prisma.debt.findMany({
        where: { userId },
        select: { id: true, name: true, kind: true, currency: true, originalMinor: true, aprBp: true, minPaymentMinor: true, startDate: true },
      }),
      prisma.debtPayment.findMany({
        where: { userId },
        select: { id: true, debtId: true, paidOn: true, amountMinor: true, interestOverrideMinor: true, note: true },
      }),
    ]);

  const day = (d: Date) => d.toISOString().slice(0, 10);
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: now.toISOString(),
    preferences: user,
    tables: {
      categories,
      clients,
      jobs: jobs.map((j) => ({ ...j, eventDate: day(j.eventDate) })),
      recurringRules: recurringRules.map((r) => ({
        ...r,
        startDate: day(r.startDate),
        endDate: r.endDate ? day(r.endDate) : null,
        nextDue: day(r.nextDue),
        lastRunAt: r.lastRunAt ? r.lastRunAt.toISOString() : null,
      })),
      expenses: expenses.map((e) => ({ ...e, spentOn: day(e.spentOn) })),
      incomes: incomes.map((i) => ({ ...i, receivedOn: day(i.receivedOn) })),
      budgets,
      goals: goals.map((g) => ({ ...g, targetDate: g.targetDate ? day(g.targetDate) : null })),
      goalContributions: goalContributions.map((c) => ({ ...c, contributedOn: day(c.contributedOn) })),
      debts: debts.map((d) => ({ ...d, startDate: day(d.startDate) })),
      debtPayments: debtPayments.map((p) => ({ ...p, paidOn: day(p.paidOn) })),
    },
  };
}

/**
 * Replaces all of this user's backed-up data with the file's contents, in one transaction.
 * Every row is written with the signed-in user's id; the file's own user fields are ignored.
 * If any check fails, nothing is changed.
 */
export async function restoreBackup(userId: string, payload: BackupPayload): Promise<Counts> {
  checkReferences(payload.tables);
  const expected = countsOf(payload.tables);
  const t = payload.tables;

  return prisma.$transaction(
    async (tx) => {
      // Children first, so no foreign key is left pointing at a deleted row.
      await tx.expense.deleteMany({ where: { userId } });
      await tx.income.deleteMany({ where: { userId } });
      await tx.debtPayment.deleteMany({ where: { userId } });
      await tx.goalContribution.deleteMany({ where: { userId } });
      await tx.budget.deleteMany({ where: { userId } });
      await tx.recurringRule.deleteMany({ where: { userId } });
      await tx.job.deleteMany({ where: { userId } });
      await tx.client.deleteMany({ where: { userId } });
      await tx.category.deleteMany({ where: { userId } });
      await tx.savingsGoal.deleteMany({ where: { userId } });
      await tx.debt.deleteMany({ where: { userId } });

      // Parents first.
      await inChunks(t.categories, (c) => tx.category.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.clients, (c) => tx.client.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.recurringRules, (c) => tx.recurringRule.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.jobs, (c) => tx.job.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.expenses, (c) => tx.expense.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.incomes, (c) => tx.income.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.budgets, (c) => tx.budget.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.goals, (c) => tx.savingsGoal.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.goalContributions, (c) => tx.goalContribution.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.debts, (c) => tx.debt.createMany({ data: c.map((r) => ({ ...r, userId })) }));
      await inChunks(t.debtPayments, (c) => tx.debtPayment.createMany({ data: c.map((r) => ({ ...r, userId })) }));

      await tx.user.update({ where: { id: userId }, data: payload.preferences });

      // Confirmation: what is in the database must match the file, or the whole restore is rolled back.
      const stored = {
        categories: await tx.category.count({ where: { userId } }),
        clients: await tx.client.count({ where: { userId } }),
        jobs: await tx.job.count({ where: { userId } }),
        recurringRules: await tx.recurringRule.count({ where: { userId } }),
        expenses: await tx.expense.count({ where: { userId } }),
        incomes: await tx.income.count({ where: { userId } }),
        budgets: await tx.budget.count({ where: { userId } }),
        goals: await tx.savingsGoal.count({ where: { userId } }),
        goalContributions: await tx.goalContribution.count({ where: { userId } }),
        debts: await tx.debt.count({ where: { userId } }),
        debtPayments: await tx.debtPayment.count({ where: { userId } }),
      };
      for (const key of Object.keys(expected) as TableName[]) {
        if (stored[key] !== expected[key]) throw new BackupFileError(`${TABLE_LABELS[key]} did not restore completely. Nothing was changed.`);
      }
      return expected;
    },
    { timeout: 60_000, maxWait: 10_000 },
  );
}

/** Parses and checks a decrypted backup. Throws BackupFileError with a message that is safe to show. */
export function parseBackup(text: string): BackupPayload {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupFileError("The backup file could not be read.");
  }
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) {
    const version = (raw as { version?: unknown } | null)?.version;
    if (version !== undefined && version !== BACKUP_VERSION) throw new BackupFileError("This backup was made by a newer version of the app.");
    throw new BackupFileError("The backup file has data that does not match what the app expects.");
  }
  checkReferences(parsed.data.tables);
  return parsed.data;
}
