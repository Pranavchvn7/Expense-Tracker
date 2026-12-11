import { CardHead } from "@/components/cards/CardHead";
import { formatDay } from "@/lib/job-math";
import { formatMoney } from "@/lib/money";
import type { IncomeReport } from "@/lib/income-report";

export function IncomeReportView({ r, periodLabel }: { r: IncomeReport; periodLabel: string }) {
  const cur = r.currency;
  return (
    <div data-testid="income-report">
      <div className="view-head">
        <div>
          <h2>Income</h2>
          <p className="muted">{periodLabel} · {r.count} entr{r.count === 1 ? "y" : "ies"} · {cur}</p>
        </div>
      </div>

      <div className="grid stats">
        <div className="card stat income"><span className="label">Total income</span><span className="value" data-testid="ir-total">{formatMoney(r.totalMinor, cur)}</span><span className="hint">Money received</span></div>
        <div className="card stat"><span className="label">Sources</span><span className="value">{r.sources.length}</span><span className="hint">Grouped by source</span></div>
      </div>

      <div className="card section">
        <CardHead title="By source" />
        {r.sources.length === 0 ? (
          <p className="muted">No income in this period.</p>
        ) : (
          <table className="responsive" data-testid="income-sources">
            <thead>
              <tr><th>Source</th><th className="num">Entries</th><th className="num">Amount</th><th className="num">Share</th></tr>
            </thead>
            <tbody>
              {r.sources.map((s) => (
                <tr key={s.source}>
                  <td data-label="Source">{s.source}</td>
                  <td className="num" data-label="Entries">{s.count}</td>
                  <td className="num" data-label="Amount">{formatMoney(s.value, cur)}</td>
                  <td className="num" data-label="Share">{r.totalMinor > 0 ? Math.round((s.value * 100) / r.totalMinor) : 0}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      <div className="card section">
        <CardHead title="Entries" />
        {r.rows.length === 0 ? (
          <p className="muted">No entries in this period.</p>
        ) : (
          <table className="responsive">
            <thead>
              <tr><th>Date</th><th>Source</th><th>Job</th><th className="num">Amount</th></tr>
            </thead>
            <tbody>
              {r.rows.map((e) => (
                <tr key={e.id}>
                  <td data-label="Date">{formatDay(e.receivedOn)}</td>
                  <td data-label="Source">
                    <span className="name-block">
                      <span className="name-cell"><span className="nm">{e.source}</span></span>
                      {e.note && <span className="muted note">{e.note}</span>}
                    </span>
                  </td>
                  <td data-label="Job">{e.job?.title ?? <span className="muted">—</span>}</td>
                  <td className="num" data-label="Amount">{formatMoney(e.amountMinor, e.currency)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {r.truncated && <p className="muted">Showing the latest {r.rows.length} entries. The totals include all of them.</p>}
      </div>
    </div>
  );
}
