import Link from "next/link";
import { monthSchema } from "@/lib/validation";
import { addMonthsKey } from "@/lib/chart-math";
import { MonthNav } from "@/components/MonthNav";
import { CollapsibleCard } from "@/components/cards/CollapsibleCard";
import { RowMenu } from "@/components/RowMenu";
import { ActionForm } from "@/components/ActionForm";
import { createRule, deleteRule, toggleRule } from "@/actions/recurring";
import { listRules, monthlyRecurringTotals } from "@/lib/recurring-queries";
import { listCategories, monthRange } from "@/lib/queries";
import { formatMoney, monthLabel } from "@/lib/money";
import { formatDay } from "@/lib/job-math";
import { IconRepeat } from "@/components/icons";
import { getUserPrefs, getUserToday } from "@/lib/preferences";
import { parsePaging } from "@/lib/paging";
import { Pager } from "@/components/Pager";
import { CategoryTag } from "@/components/CategoryTag";
import { Select } from "@/components/Select";

const FREQ = { WEEKLY: "Every week", MONTHLY: "Every month", YEARLY: "Every year" } as const;

export default async function RecurringPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const { page, perPage } = parsePaging(sp);
  const rawMonth = monthSchema.safeParse(Array.isArray(sp.month) ? sp.month[0] : sp.month);
  const [{ rows: rules, hasNext }, cats, today, prefs] = await Promise.all([
    listRules(page, perPage),
    listCategories(),
    getUserToday(),
    getUserPrefs(),
  ]);
  const month = rawMonth.success && rawMonth.data <= today.month ? rawMonth.data : today.month;
  const { start, end } = monthRange(month);
  const totals = await monthlyRecurringTotals(prefs.currency, start, end);
  const monthlyNet = totals.incomeMinor - totals.expenseMinor;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Recurring</h1>
          <p>Rent, subscriptions, salary: added automatically when they fall due</p>
        </div>
        <MonthNav
          label={monthLabel(month)}
          prevHref={`/recurring?month=${addMonthsKey(month, -1)}`}
          nextHref={`/recurring?month=${addMonthsKey(month, 1)}`}
          nextDisabled={month >= today.month}
        />
      </div>

      {/* Open by default when there is nothing yet, so the first item is one tap away. */}
      <details className="add" open={rules.length === 0}>
        <summary>Add a recurring item</summary>
        <div className="body">
          <ActionForm action={createRule} testId="create-rule" submitLabel="Save recurring item" className="stack recurring-form" resetOnSuccess>
            <div className="row">
              <label>Type
                <Select name="kind" defaultValue="EXPENSE">
                  <option value="EXPENSE">Expense</option>
                  <option value="INCOME">Income</option>
                </Select>
              </label>
              <label>Amount
                <input name="amount" inputMode="decimal" pattern="\d{1,9}(\.\d{1,2})?" placeholder="0.00" required />
              </label>
              <label>Repeats
                <Select name="frequency" defaultValue="MONTHLY">
                  <option value="WEEKLY">Weekly</option>
                  <option value="MONTHLY">Monthly</option>
                  <option value="YEARLY">Yearly</option>
                </Select>
              </label>
            </div>
            <label>Name (description or income source)
              <input name="label" maxLength={80} placeholder="Rent, Netflix, Salary…" required />
            </label>
            <div className="row">
              <label>First date
                <input name="startDate" type="date" defaultValue={today.iso} required />
              </label>
              <label>Ends on (optional)
                <input name="endDate" type="date" />
              </label>
              <label className="cat-field">Category (expenses only)
                <Select name="categoryId" defaultValue="">
                  <option value="">Uncategorised</option>
                  {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </Select>
              </label>
            </div>
            <label>Note (optional)
              <textarea name="note" maxLength={500} rows={2} />
            </label>
            <p className="muted">
              The first date can be up to a year back or ahead. Items dated in the past are filled in
              the next time you open the app. Monthly items on the 29th–31st use the last day of
              shorter months.
            </p>
          </ActionForm>
        </div>
      </details>

      {totals.expenseCount + totals.incomeCount > 0 && (
        <div className="grid stats section" data-testid="recurring-totals">
          <div className="card stat spend">
            <span className="label">Expenses a month</span>
            <span className="value">{formatMoney(totals.expenseMinor, prefs.currency)}</span>
            <span className="hint">{totals.expenseCount} active expense item{totals.expenseCount === 1 ? "" : "s"}</span>
          </div>
          <div className="card stat income">
            <span className="label">Income a month</span>
            <span className="value">{formatMoney(totals.incomeMinor, prefs.currency)}</span>
            <span className="hint">{totals.incomeCount} active income item{totals.incomeCount === 1 ? "" : "s"}</span>
          </div>
          <div className={`card stat ${monthlyNet >= 0 ? "pos" : "neg"}`}>
            <span className="label">Left over</span>
            <span className="value">{formatMoney(monthlyNet, prefs.currency)}</span>
            <span className="hint">Estimated. Weekly and yearly items are averaged per month.</span>
          </div>
        </div>
      )}

      <CollapsibleCard title="Recurring items" testId="recurring-list">
        {rules.length === 0 ? (
          <div className="empty">
            <IconRepeat />
            <strong>No recurring items yet</strong>
            <span>Add rent, a subscription or your salary once and it is recorded for you every time.</span>
          </div>
        ) : (
          <table className="responsive">
            <thead>
              <tr><th>Name</th><th>Repeats</th><th>Next</th><th className="num">Amount</th><th><span className="sr-only">Actions</span></th></tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id}>
                  <td data-label="Name">
                    <span className="name-cell">
                      <span className="nm">{r.label}</span>
                      <span className="tag">{r.kind === "INCOME" ? "Income" : "Expense"}</span>
                      {!r.active && <span className="tag">{r.endDate && r.nextDue > r.endDate ? "Ended" : "Paused"}</span>}
                      {r.category && <CategoryTag name={r.category.name} color={r.category.color} />}
                    </span>
                  </td>
                  <td data-label="Repeats">{FREQ[r.frequency]}</td>
                  <td data-label="Next">{r.active ? formatDay(r.nextDue) : "–"}</td>
                  <td className={`num ${r.kind === "INCOME" ? "income" : ""}`} data-label="Amount">
                    {r.kind === "INCOME" ? "+" : ""}{formatMoney(r.amountMinor, r.currency)}
                  </td>
                  <td className="nolabel">
                    <RowMenu>
                      <Link className="btn ghost small" href={`/recurring/${r.id}/edit`}>Edit</Link>
                      {(r.active || !(r.endDate && r.nextDue > r.endDate)) && (
                        <ActionForm action={toggleRule} testId="toggle-rule" submitLabel={r.active ? "Pause" : "Resume"}>
                          <input type="hidden" name="id" value={r.id} />
                        </ActionForm>
                      )}
                      <ActionForm
                        action={deleteRule} testId="delete-rule"
                        submitLabel="Delete"
                        danger
                        confirmMessage="Delete this recurring item? Entries already created are kept."
                      >
                        <input type="hidden" name="id" value={r.id} />
                      </ActionForm>
                    </RowMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <Pager basePath="/recurring" params={{}} page={page} perPage={perPage} hasNext={hasNext} rowCount={rules.length} />
      </CollapsibleCard>
    </>
  );
}
