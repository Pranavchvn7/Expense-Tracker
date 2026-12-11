import Link from "next/link";
import { ReportFilters } from "@/components/ReportFilters";
import { AreaChart } from "@/components/charts/AreaChart";
import { DonutChart } from "@/components/charts/DonutChart";
import { CardHead } from "@/components/cards/CardHead";
import { CategoryDetailCard, TopExpensesCard } from "@/components/cards/ListCards";
import { PaidWithCarousel, type PaidWithItem } from "@/components/PaidWithCarousel";
import { CategoryTag } from "@/components/CategoryTag";
import { Pager } from "@/components/Pager";
import { getReport, listReportExpenses } from "@/lib/report-queries";
import { parseReportQuery, rangeQuery, resolveRange } from "@/lib/report-range";
import { incomeReport } from "@/lib/income-report";
import { paymentLabel } from "@/lib/payment-method";
import { formatMoney, monthLabel } from "@/lib/money";
import { getUserPrefs, getUserToday } from "@/lib/preferences";
import { clientReport, freelanceSummary, jobReport, reportPicker } from "@/lib/freelance-queries";
import { formatDay } from "@/lib/job-math";
import { ReportTabs } from "@/components/ReportTabs";
import { ReportEntityForm } from "@/components/ReportEntityForm";
import { ClientReportView } from "@/components/reports/ClientReportView";
import { JobReportView } from "@/components/reports/JobReportView";
import { IncomeReportView } from "@/components/reports/IncomeReportView";
import { ReportRangeForm } from "@/components/ReportRangeForm";
import { uuid } from "@/lib/validation";
import { FreelanceSummary } from "@/components/FreelanceSummary";
import { parsePaging } from "@/lib/paging";
import { IconInbox } from "@/components/icons";

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const today = await getUserToday();
  const prefs = await getUserPrefs();
  const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const freelance = prefs.workMode !== "SALARIED";
  const requested = first(sp.view);
  const view: "period" | "client" | "job" | "income" = requested === "income" ? "income" : freelance && (requested === "client" || requested === "job") ? requested : "period";

  if (view !== "period") {
    const pickedId = uuid.safeParse(first(view === "client" ? sp.client : sp.job));
    const id = pickedId.success ? pickedId.data : null;
    const { input } = parseReportQuery(sp);
    const { range, notice } = resolveRange(input, today.iso);
    const lastShown = range.endIso > today.iso ? today.iso : range.endIso;
    const [picked, cr, jr, ir] = await Promise.all([
      reportPicker(),
      id && view === "client" ? clientReport(id, range) : Promise.resolve(null),
      id && view === "job" ? jobReport(id) : Promise.resolve(null),
      view === "income" ? incomeReport(range) : Promise.resolve(null),
    ]);
    const qs = new URLSearchParams(rangeQuery(range)).toString();
    const title = view === "client" ? "Client report" : view === "job" ? "Job report" : "Income report";
    return (
      <>
        <div className="page-head">
          <div>
            <h1>Reports</h1>
            <p>{title}</p>
          </div>
        </div>
        <ReportTabs view={view} freelance={freelance} />
        {view === "job" ? (
          <ReportEntityForm
            view="job"
            options={picked.jobs.map((j) => ({ id: j.id, label: `${j.title} · ${j.client.name} · ${formatDay(j.eventDate)}` }))}
            selectedId={id ?? undefined}
            pdfHref={id ? `/reports/job/${id}/pdf` : undefined}
          />
        ) : (
          <ReportRangeForm
            key={`${view}|${range.kind}|${range.startIso}|${range.endIso}|${id ?? ""}`}
            view={view}
            label={view === "client" ? "Client" : undefined}
            options={view === "client" ? picked.clients.map((c) => ({ id: c.id, label: c.archived ? `${c.name} (archived)` : c.name })) : undefined}
            selectedId={id ?? undefined}
            period={range.kind}
            month={range.startIso.slice(0, 7)}
            year={range.startIso.slice(0, 4)}
            from={range.startIso}
            to={lastShown}
            maxMonth={today.month}
            maxDate={today.iso}
            pdfHref={view === "income" ? `/reports/income/pdf?${qs}` : id ? `/reports/client/${id}/pdf?${qs}` : undefined}
          />
        )}
        {notice && <p className="notice" role="note">{notice}</p>}
        {cr && <ClientReportView r={cr} todayIso={today.iso} periodLabel={range.label} pdfHref={`/reports/client/${cr.client.id}/pdf?${qs}`} />}
        {jr && <JobReportView r={jr} />}
        {ir && <IncomeReportView r={ir} periodLabel={range.label} />}
        {id && !cr && !jr && view !== "income" && <div className="card"><div className="empty"><IconInbox /><strong>That report was not found</strong></div></div>}
      </>
    );
  }
  const { input, categoryIds, includeNone } = parseReportQuery(sp);
  const { range, notice } = resolveRange(input, today.iso);
  const { page, perPage } = parsePaging(sp);
  const [r, tx, fl] = await Promise.all([
    getReport(range, categoryIds, includeNone),
    listReportExpenses(range, categoryIds, includeNone, page, perPage),
    prefs.workMode === "SALARIED" ? Promise.resolve(null) : freelanceSummary(range),
  ]);

  // Only the validated range and ids are used to build links (PDF, pager).
  const base: Record<string, string | string[]> = { period: range.kind };
  if (range.kind === "month") base.month = range.startIso.slice(0, 7);
  if (range.kind === "year") base.year = range.startIso.slice(0, 4);
  if (range.kind === "custom") {
    base.from = range.startIso;
    base.to = range.endIso;
  }
  const cats = [...categoryIds, ...(includeNone ? ["none"] : [])];
  if (cats.length) base.cat = cats;
  const pdf = new URLSearchParams();
  for (const [k, v] of Object.entries(base)) (Array.isArray(v) ? v : [v]).forEach((x) => pdf.append(k, x));

  const lastShown = range.endIso > today.iso ? today.iso : range.endIso;
  const days = Math.max(1, Math.round((Date.parse(lastShown) - Date.parse(range.startIso)) / 86_400_000) + 1);
  const net = r.incomeMinor - r.spentMinor;
  const flHasData = Boolean(fl && (fl.jobsCompleted + fl.jobsPending + fl.jobsCancelled > 0 || fl.receivedMinor > 0 || fl.costsMinor > 0));
  const empty = r.expenseCount === 0 && r.incomeMinor === 0 && !flHasData;
  // Paid with: every method in this period, each with its share of spending (same carousel as the Dashboard).
  const paidWith: PaidWithItem[] = r.payments
    .filter((p) => p.value > 0)
    .map((p) => ({
      method: p.method,
      label: paymentLabel(p.method),
      count: p.count,
      valueText: formatMoney(p.value, r.currency),
      share: r.spentMinor > 0 ? Math.round((p.value * 100) / r.spentMinor) : 0,
    }));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Reports</h1>
          <p>{range.label}{r.filtered ? " · filtered by category" : ""} · {r.currency}</p>
        </div>
      </div>

      <ReportTabs view="period" freelance={freelance} />
      <ReportFilters
        pdfHref={`/reports/pdf?${pdf.toString()}`}
        key={`${range.kind}|${range.startIso}|${range.endIso}|${cats.join(",")}`}
        period={range.kind}
        month={range.startIso.slice(0, 7)}
        year={range.startIso.slice(0, 4)}
        from={range.startIso}
        to={lastShown}
        maxMonth={today.month}
        maxDate={today.iso}
        categories={r.allCategories.map((c) => ({ id: c.id, name: c.name }))}
        selected={categoryIds}
        includeNone={includeNone}
      />
      {notice && <p className="notice" role="note">{notice}</p>}

      {/* Everything below refreshes when the filters change; the filter form above stays put. */}
      <div id="report-body" className="region">
        {empty ? (
          <div className="card section">
            <div className="empty">
              <IconInbox />
              <strong>Nothing to report for {range.label}</strong>
              <span>Try another period or clear the category filter.</span>
            </div>
          </div>
        ) : (
          <>
            <div className="grid stats section">
              <div className="card stat spend"><span className="label">Spent</span><span className="value">{formatMoney(r.spentMinor, r.currency)}</span><span className="hint">{r.expenseCount} expense{r.expenseCount === 1 ? "" : "s"}</span></div>
              {!r.filtered && (
                <div className="card stat income"><span className="label">Income</span><span className="value">{formatMoney(r.incomeMinor, r.currency)}</span><span className="hint">Money received</span></div>
              )}
              {!r.filtered && (
                <div className={`card stat ${net >= 0 ? "pos" : "neg"}`}><span className="label">Balance</span><span className="value">{formatMoney(net, r.currency)}</span><span className="hint">Income minus spending</span></div>
              )}
              <div className="card stat"><span className="label">Average per day</span><span className="value">{formatMoney(Math.round(r.spentMinor / days), r.currency)}</span><span className="hint">Over {days} day{days === 1 ? "" : "s"}</span></div>
            </div>
            {r.filtered && <p className="muted section">Income and balance are not shown with a category filter.</p>}

            {fl && flHasData && (
              <>
                <FreelanceSummary s={fl} periodLabel={range.label} testId="report-freelance" />
                {r.filtered && <p className="muted">Freelance figures ignore the category filter.</p>}
              </>
            )}

            {r.months.length > 1 && (
              <div className="card section">
                <CardHead title="By month">
                  {!r.filtered && (
                    <div className="key">
                      <span><i className="dot income" />Income</span>
                      <span><i className="dot spend" />Spent</span>
                    </div>
                  )}
                </CardHead>
                {!r.filtered && <AreaChart months={r.months} income={r.monthlyIncome} spent={r.monthlySpent} currency={r.currency} />}
                <table className="responsive">
                  <thead>
                    <tr><th>Month</th>{!r.filtered && <th className="num">Income</th>}<th className="num">Spent</th>{!r.filtered && <th className="num">Balance</th>}</tr>
                  </thead>
                  <tbody>
                    {r.months.map((m, i) => (
                      <tr key={m}>
                        <td data-label="Month">{monthLabel(m)}</td>
                        {!r.filtered && <td className="num income" data-label="Income">{formatMoney(r.monthlyIncome[i] ?? 0, r.currency)}</td>}
                        <td className="num" data-label="Spent">{formatMoney(r.monthlySpent[i] ?? 0, r.currency)}</td>
                        {!r.filtered && <td className="num" data-label="Balance">{formatMoney((r.monthlyIncome[i] ?? 0) - (r.monthlySpent[i] ?? 0), r.currency)}</td>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {r.categories.length > 0 && (
              <div className="grid two section equal">
                <div className="card panel">
                  <CardHead title="By category" />
                  <div className="card-body"><DonutChart items={r.categories} currency={r.currency} /></div>
                </div>
                <CategoryDetailCard categories={r.categories} spentMinor={r.spentMinor} currency={r.currency} />
              </div>
            )}

            <div className="grid two section equal">
              <TopExpensesCard rows={r.top.map((t) => ({ description: t.description, sub: `${formatDay(new Date(t.date))} · ${t.category}`, amountMinor: t.amountMinor }))} currency={r.currency} />
              <div className="card panel">
                <CardHead title="Paid with" />
                {paidWith.length === 0 ? <p className="muted">No expenses in this period.</p> : <PaidWithCarousel items={paidWith} />}
              </div>
            </div>

            <div className="card section" id="transactions">
              <CardHead title="All expenses in this report" />
              {tx.rows.length === 0 ? (
                <p className="muted">No expenses match these filters.</p>
              ) : (
                <table className="responsive">
                  <thead>
                    <tr><th>Date</th><th>Description</th><th>Category</th><th>Paid with</th><th className="num">Amount</th></tr>
                  </thead>
                  <tbody>
                    {tx.rows.map((e) => (
                      <tr key={e.id}>
                        <td data-label="Date">{formatDay(e.spentOn)}</td>
                        <td data-label="Description">
                          <span className="name-block">
                            <span className="name-cell"><span className="nm">{e.description}</span></span>
                            {e.note && <span className="muted note">{e.note}</span>}
                          </span>
                        </td>
                        <td data-label="Category"><CategoryTag name={e.category?.name} color={e.category?.color} /></td>
                        <td data-label="Paid with">{e.paymentMethod ? paymentLabel(e.paymentMethod) : <span className="muted">—</span>}</td>
                        <td className="num" data-label="Amount">{formatMoney(e.amountMinor, e.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
              <Pager basePath="/reports" params={base} page={page} perPage={perPage} hasNext={tx.hasNext} rowCount={tx.rows.length} anchor="transactions" />
            </div>

            <p className="muted section">
              Amounts are in your current currency ({r.currency}); older entries in another currency are not included.{" "}
              <Link href="/expenses">Open expenses</Link>
            </p>
          </>
        )}
      </div>
    </>
  );
}
