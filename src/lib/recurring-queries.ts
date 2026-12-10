import "server-only";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";

export async function listRules(page: number, perPage: number) {
  const { userId } = await requireSession();
  const rows = await prisma.recurringRule.findMany({
    where: { userId },
    orderBy: [{ active: "desc" }, { nextDue: "asc" }, { id: "asc" }],
    skip: (page - 1) * perPage,
    take: perPage + 1,
    select: {
      id: true,
      kind: true,
      amountMinor: true,
      currency: true,
      label: true,
      frequency: true,
      nextDue: true,
      endDate: true,
      active: true,
      category: { select: { name: true, color: true } },
    },
  });
  return { rows: rows.slice(0, perPage), hasNext: rows.length > perPage };
}

export async function getRule(id: string) {
  const { userId } = await requireSession();
  return prisma.recurringRule.findFirst({
    where: { id, userId },
    select: {
      id: true,
      kind: true,
      amountMinor: true,
      label: true,
      note: true,
      categoryId: true,
      frequency: true,
      startDate: true,
      endDate: true,
    },
  });
}

/**
 * Estimated monthly totals of the active items in one currency: weekly x 52/12, monthly x 1, yearly / 12.
 * Items that have already ended (end date before today) are left out.
 */
/** Totals for rules that are running at some point in [start, end). */
export async function monthlyRecurringTotals(currency: string, start: Date, end: Date) {
  const { userId } = await requireSession();
  const rows = await prisma.recurringRule.findMany({
    where: {
      userId,
      active: true,
      currency,
      startDate: { lt: end },
      OR: [{ endDate: null }, { endDate: { gte: start } }],
    },
    select: { kind: true, amountMinor: true, frequency: true },
  });
  const factor = { WEEKLY: 52 / 12, MONTHLY: 1, YEARLY: 1 / 12 } as const;
  let expenseMinor = 0;
  let incomeMinor = 0;
  let expenseCount = 0;
  let incomeCount = 0;
  for (const r of rows) {
    const monthly = r.amountMinor * factor[r.frequency];
    if (r.kind === "INCOME") {
      incomeMinor += monthly;
      incomeCount += 1;
    } else {
      expenseMinor += monthly;
      expenseCount += 1;
    }
  }
  return { expenseMinor: Math.round(expenseMinor), incomeMinor: Math.round(incomeMinor), expenseCount, incomeCount };
}
