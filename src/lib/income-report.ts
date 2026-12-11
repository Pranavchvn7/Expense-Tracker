import "server-only";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { getUserCurrency } from "@/lib/preferences";
import type { ReportRange } from "@/lib/report-range";

const ROW_LIMIT = 500;

/**
 * Income for a date range: the total, grouped by source (so Salary is one source), and the entries.
 * userId in every filter, the user's own currency only, explicit selects, bounded row count.
 */
export async function incomeReport(range: ReportRange) {
  const { userId } = await requireSession();
  const currency = await getUserCurrency();
  const where = { userId, currency, receivedOn: { gte: range.start, lt: range.end } };
  const [total, bySource, rows] = await Promise.all([
    prisma.income.aggregate({ where, _sum: { amountMinor: true }, _count: { _all: true } }),
    prisma.income.groupBy({ by: ["source"], where, _sum: { amountMinor: true }, _count: { _all: true } }),
    prisma.income.findMany({
      where,
      orderBy: [{ receivedOn: "desc" }, { createdAt: "desc" }],
      take: ROW_LIMIT,
      select: {
        id: true,
        source: true,
        note: true,
        amountMinor: true,
        currency: true,
        receivedOn: true,
        job: { select: { title: true } },
      },
    }),
  ]);
  const totalMinor = total._sum.amountMinor ?? 0;
  return {
    currency,
    totalMinor,
    count: total._count._all,
    sources: bySource
      .map((r) => ({ source: r.source, value: r._sum.amountMinor ?? 0, count: r._count._all }))
      .sort((a, b) => b.value - a.value),
    rows,
    truncated: total._count._all > rows.length,
  };
}

export type IncomeReport = Awaited<ReturnType<typeof incomeReport>>;
