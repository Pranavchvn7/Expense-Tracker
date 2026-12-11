import { requireSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { HttpError } from "@/lib/errors";
import { getUserToday } from "@/lib/preferences";
import { buildTablePdf } from "@/lib/report-pdf";
import { incomeReport } from "@/lib/income-report";
import { parseReportQuery, resolveRange, searchToRecord } from "@/lib/report-range";

export const dynamic = "force-dynamic";

const num = (minor: number) =>
  `${minor < 0 ? "-" : ""}${new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(minor) / 100)}`;

/** GET /reports/income/pdf?period=&month=&year=&from=&to= */
export async function GET(req: Request) {
  try {
    const { userId } = await requireSession();
    await rateLimit(`report:pdf:${userId}`, 10, 60);
    const today = await getUserToday();
    const { input } = parseReportQuery(searchToRecord(new URL(req.url).searchParams));
    const { range } = resolveRange(input, today.iso);
    const r = await incomeReport(range);
    const bytes = await buildTablePdf({
      title: "Income report",
      subtitle: range.label,
      note: `Amounts in ${r.currency}`,
      generatedOn: today.iso,
      summary: [
        ["Total income", num(r.totalMinor)],
        ["Entries", String(r.count)],
      ],
      tables: [
        {
          heading: "By source",
          cols: [{ label: "Source", w: 299 }, { label: "Entries", w: 100, align: "right" }, { label: "Amount", w: 100, align: "right" }],
          rows: r.sources.map((s) => [s.source, String(s.count), num(s.value)]),
        },
        {
          heading: "Entries",
          cols: [{ label: "Date", w: 70 }, { label: "Source", w: 150 }, { label: "Job", w: 180 }, { label: "Amount", w: 99, align: "right" }],
          rows: r.rows.map((e) => [e.receivedOn.toISOString().slice(0, 10), e.source, e.job?.title ?? "", num(e.amountMinor)]),
        },
      ],
    });
    return new Response(Buffer.from(bytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="income-report-${today.iso}.pdf"`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof HttpError) return new Response(err.message, { status: err.status });
    console.error("[income-report-pdf-error]", err instanceof Error ? err.name : "unknown");
    return new Response("The report could not be created. Please try again.", { status: 500 });
  }
}
