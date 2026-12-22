import Link from "next/link";
import { RowMenu } from "@/components/RowMenu";
import { materializeRecurring } from "@/lib/recurring";
import { ActionForm } from "@/components/ActionForm";
import { Pager } from "@/components/Pager";
import { Select } from "@/components/Select";
import { SoftForm } from "@/components/SoftForm";
import { SortHeader } from "@/components/SortHeader";
import { CategoryTag } from "@/components/CategoryTag";
import { ExpenseWorkspace, PanelButton, PanelSection, RowSelect, SelectAll, type Panel } from "@/components/expenses/ExpenseWorkspace";
import { EditableDescription, EditablePaidWith } from "@/components/expenses/InlineEdit";
import { MonthStepper } from "@/components/expenses/MonthStepper";
import { ExpenseMonthReset } from "@/components/expenses/MonthReset";
import { createExpense, deleteExpense, setReconciled } from "@/actions/expenses";
import { getExpense, listCategories, listExpenses, paymentBreakdown } from "@/lib/queries";
import { uuid } from "@/lib/validation";
import { PAYMENT_METHODS, paymentLabel } from "@/lib/payment-method";
import { getUserCurrency } from "@/lib/preferences";
import { formatMoney, monthLabel } from "@/lib/money";
import { parseListQuery } from "@/lib/validation";
import { parsePaging, buildHref } from "@/lib/paging";
import { getUserToday } from "@/lib/preferences";
import { COST_LABEL } from "@/lib/pay-math";
import { IconFilter, IconInbox, IconSearch } from "@/components/icons";

export default async function ExpensesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const today = await getUserToday();
  const { month, q, categoryId, sort, dir, paymentMethod, reconciled } = parseListQuery(sp, today.month);
  const { page, perPage } = parsePaging(sp);
  const openAdd = (Array.isArray(sp.add) ? sp.add[0] : sp.add) === "1";
  // "Copy" pre-fills the add form from one of your own expenses (looked up by id AND owner).
  const rawFrom = Array.isArray(sp.from) ? sp.from[0] : sp.from;
  const fromId = uuid.safeParse(rawFrom);
  const rawJob = Array.isArray(sp.job) ? sp.job[0] : sp.job;
  const jobParsed = uuid.safeParse(rawJob);
  const jobId = jobParsed.success ? jobParsed.data : undefined;
  const rawClient = Array.isArray(sp.client) ? sp.client[0] : sp.client;
  const clientParsed = uuid.safeParse(rawClient);
  const clientFilter = clientParsed.success && !jobId ? clientParsed.data : undefined;
  // Searches and filters skip the recurring check (it runs on normal page loads), and the
  // independent lookups run together, so a search returns sooner.
  if (!q) await materializeRecurring();
  const [copy, currency] = await Promise.all([
    fromId.success ? getExpense(fromId.data) : Promise.resolve(null),
    getUserCurrency(),
  ]);
  const [{ rows, hasNext, totals, total }, cats, methods] = await Promise.all([
    listExpenses({ month, q, categoryId, page, perPage, sort, dir, paymentMethod, reconciled, jobId, clientId: clientFilter }),
    listCategories(),
    paymentBreakdown(month, currency),
  ]);
  // Totals per payment method, split into matched / not yet matched with a statement.
  const byMethod = new Map<string, { total: number; open: number; count: number }>();
  for (const m of methods) {
    const key = m.method ?? "NONE";
    const cur = byMethod.get(key) ?? { total: 0, open: 0, count: 0 };
    cur.total += m.totalMinor;
    cur.count += m.count;
    if (!m.reconciled) cur.open += m.totalMinor;
    byMethod.set(key, cur);
  }

  // Only validated values go into links; React escapes attributes on render.
  const keep = {
    month,
    q,
    categoryId,
    pm: paymentMethod,
    rec: reconciled,
    sort: sort === "date" ? undefined : sort,
    dir: dir === "desc" ? undefined : dir,
    pp: perPage === 10 ? undefined : String(perPage),
    job: jobId,
    client: clientFilter,
  };
  const sortParams = { month, q, categoryId, pm: paymentMethod, rec: reconciled, pp: keep.pp, job: jobId, client: clientFilter };
  const hasFilter = Boolean(q || categoryId || paymentMethod || reconciled);
  const activeFilters = [categoryId, paymentMethod, reconciled].filter(Boolean).length;
  const clearSearchHref = buildHref("/expenses", { ...keep, q: undefined });
  const filterKey = [categoryId, paymentMethod, reconciled].join("|");
  const openToken = copy ? copy.id : openAdd ? "add" : "";
  const initialPanel: Panel | null = openAdd || copy ? "add" : null;
  const rowIds = rows.map((r) => r.id);

  const addPanel = (
    // key: a different copied expense remounts this, so it starts again from the copied values.
    <ActionForm key={copy?.id ?? "new"} action={createExpense} testId="create-expense" offlineKind="expense" submitLabel="Add expense" className="stack" resetOnSuccess successHref={copy ? "/expenses" : undefined}>
      {copy && (
        <p className="notice" role="note">
          Copied from “{copy.description}”. Change anything you like, then add it.{" "}
          <Link href="/expenses?add=1#add-expense" data-testid="copy-cancel">Clear</Link>
        </p>
      )}
      <div className="row">
        <label>Amount
          <input name="amount" defaultValue={copy ? (copy.amountMinor / 100).toFixed(2) : undefined} inputMode="decimal" pattern="\d{1,9}(\.\d{1,2})?" placeholder="0.00" required />
        </label>
        <label>Date
          <input name="spentOn" type="date" defaultValue={today.iso} max={today.iso} required />
        </label>
      </div>
      <label>Description
        <input name="description" defaultValue={copy?.description} maxLength={120} required />
      </label>
      <div className="row">
        <label>Category
          <Select name="categoryId" defaultValue={copy?.categoryId ?? ""}>
            <option value="">Uncategorised</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </label>
        <label>Paid with
          <Select name="paymentMethod" defaultValue={copy?.paymentMethod ?? ""}>
            <option value="">Not set</option>
            {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </Select>
        </label>
      </div>
      <label>Note (optional)
        <textarea name="note" defaultValue={copy?.note ?? ""} maxLength={500} rows={2} />
      </label>
    </ActionForm>
  );

  const paidPanel = (
    <>
      <p className="muted">Tick expenses as matched when you have found them on your bank or card statement; what is left is not matched yet.</p>
      {byMethod.size === 0 ? (
        <p className="muted">No expenses this month yet.</p>
      ) : (
        <div className="method-grid">
          {[...byMethod.entries()].map(([key, v]) => (
            <Link
              key={key}
              className="method-card"
              href={buildHref("/expenses", { month, pm: key === "NONE" ? undefined : key })}
            >
              <strong>{key === "NONE" ? "Not set" : paymentLabel(key)}</strong>
              <span className="amt">{formatMoney(v.total, currency)}</span>
              <span className="muted">{v.count} expense{v.count === 1 ? "" : "s"}{v.open > 0 ? ` · ${formatMoney(v.open, currency)} not matched` : " · all matched"}</span>
            </Link>
          ))}
        </div>
      )}
    </>
  );

  return (
    <ExpenseWorkspace
      title="Expenses"
      subtitle={`${jobId || clientFilter ? "All months" : monthLabel(month)}${totals.length > 0 ? ` · ${totals.map((t) => formatMoney(t._sum.amountMinor ?? 0, t.currency)).join(" · ")}` : ""}`}
      openToken={openToken}
      initialPanel={initialPanel}
      rowIds={rowIds}
      addPanel={addPanel}
      paidPanel={paidPanel}
      toolbar={
        <>
          <ExpenseMonthReset />
          {(jobId || clientFilter) && (
            <p className="notice" role="note" data-testid="expense-job-filter">
              Showing only costs linked to {jobId ? "one job" : "one client's jobs"}, all months.{" "}
              <Link href="/expenses" data-testid="expense-job-filter-clear">Show all expenses</Link>
            </p>
          )}
          {/* One form for search, month and the filters. SoftForm updates just the records grid, not the whole page. */}
          <SoftForm
            key={[month, q, categoryId, paymentMethod, reconciled].join("|")}
            className="expense-toolbar"
            action="/expenses"
            busyId="records"
            label="Filter expenses"
          >
            <label className="expense-search">
              <span className="sr-only">Search</span>
              <span className="search">
                <IconSearch />
                <input type="search" name="q" maxLength={60} defaultValue={q ?? ""} placeholder="Search description or note, then press Enter" />
                {q && (
                  <Link className="clear" href={clearSearchHref} aria-label="Clear search" title="Clear search">×</Link>
                )}
              </span>
            </label>
            <MonthStepper initial={month} max={today.month} />
            <PanelButton panel="filter" className="btn ghost filter-btn" badge={activeFilters}>
              <IconFilter />
              Filter
            </PanelButton>
            {keep.sort && <input type="hidden" name="sort" value={keep.sort} />}
            {keep.dir && <input type="hidden" name="dir" value={keep.dir} />}
            {keep.pp && <input type="hidden" name="pp" value={keep.pp} />}
            {keep.job && <input type="hidden" name="job" value={keep.job} />}
            {keep.client && <input type="hidden" name="client" value={keep.client} />}

            {/* Lives inside the form, so its Select values submit with the search. */}
            <PanelSection panel="filter">
              <div className="expense-filter-grid" key={filterKey}>
                <label>Category
                  <Select name="categoryId" defaultValue={categoryId ?? ""} portal>
                    <option value="">All</option>
                    {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </Select>
                </label>
                <label>Paid with
                  <Select name="pm" defaultValue={paymentMethod ?? ""} portal>
                    <option value="">All</option>
                    {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                  </Select>
                </label>
                <label>Statement
                  <Select name="rec" defaultValue={reconciled ?? ""} portal>
                    <option value="">All</option>
                    <option value="no">Not matched yet</option>
                    <option value="yes">Matched</option>
                  </Select>
                </label>
                <div className="expense-filter-actions">
                  <button className="btn" type="submit">Apply</button>
                  {hasFilter && <Link className="btn ghost" href={buildHref("/expenses", { month })}>Reset</Link>}
                </div>
              </div>
            </PanelSection>
          </SoftForm>
        </>
      }
    >
      <div className="card section region expense-records" id="records" data-testid="expense-records">
        {rows.length === 0 ? (
          <div className="empty" data-testid="expense-empty">
            <IconInbox />
            {q ? (
              <>
                <strong>No expenses match “{q}”</strong>
                <span>Try another word, or check the month and filters.</span>
                <Link className="btn ghost small" href={clearSearchHref}>Clear search</Link>
              </>
            ) : (
              <>
                <strong>No expenses found</strong>
                <span>Nothing matches this month and filter. Use “Add expense” above.</span>
              </>
            )}
          </div>
        ) : (
          <table className="responsive expense-table">
            <thead>
              <tr>
                <th className="select-cell"><SelectAll /></th>
                <SortHeader label="Date" column="date" sort={sort} dir={dir} basePath="/expenses" params={sortParams} />
                <SortHeader label="Description" column="description" sort={sort} dir={dir} basePath="/expenses" params={sortParams} />
                <SortHeader label="Category" column="category" sort={sort} dir={dir} basePath="/expenses" params={sortParams} />
                <th>Paid with</th>
                <SortHeader label="Amount" column="amount" sort={sort} dir={dir} basePath="/expenses" params={sortParams} className="num" />
                <th><span className="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((e) => (
                <tr key={e.id} data-testid="expense-row">
                  <td className="select-cell nolabel">
                    <RowSelect id={e.id} label={e.description} />
                  </td>
                  <td data-label="Date">{e.spentOn.toISOString().slice(0, 10)}</td>
                  <td data-label="Description">
                    <span className="name-block">
                      <EditableDescription id={e.id} value={e.description} />
                      {e.job && <span className="muted note row-extra" data-testid="cost-job">Job: <Link href={`/jobs/${e.job.id}`}>{e.job.title}</Link></span>}
                      {e.note && <span className="muted note row-extra">{e.note}</span>}
                    </span>
                  </td>
                  <td data-label="Category">
                    <span className="cat-cell">
                      <CategoryTag name={e.category?.name} color={e.category?.color} />
                      {e.job && e.costKind && <span className="tag row-extra" data-testid="cost-kind">{COST_LABEL[e.costKind]}</span>}
                      {e.recurringRuleId && <span className="tag row-extra">Recurring</span>}
                    </span>
                  </td>
                  <td data-label="Paid with">
                    <EditablePaidWith id={e.id} value={e.paymentMethod} />
                  </td>
                  <td className="num" data-label="Amount">{formatMoney(e.amountMinor, e.currency)}</td>
                  <td className="nolabel">
                    <RowMenu>
                      <ActionForm action={setReconciled} testId="set-reconciled" submitLabel={e.reconciled ? "✓ Matched" : "Match"} className={e.reconciled ? "matched" : undefined}>
                        <input type="hidden" name="id" value={e.id} />
                        <input type="hidden" name="reconciled" value={e.reconciled ? "0" : "1"} />
                      </ActionForm>
                      <Link className="btn ghost small" href={`/expenses/${e.id}/edit`} data-testid="expense-edit">Edit</Link>
                      <Link className="btn ghost small" href={`/expenses?add=1&from=${e.id}#add-expense`} data-testid="expense-copy">Copy</Link>
                      <ActionForm
                        action={deleteExpense} testId="delete-expense"
                        submitLabel="Delete"
                        danger
                        confirmMessage="Delete this expense?"
                      >
                        <input type="hidden" name="id" value={e.id} />
                      </ActionForm>
                    </RowMenu>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <div className="expense-footer">
          <span className="expense-total" data-testid="expense-total">Total {total} items</span>
          <Pager
          basePath="/expenses"
          params={{ month, q, categoryId, pm: paymentMethod, rec: reconciled, sort: keep.sort, dir: keep.dir, job: jobId, client: clientFilter }}
          page={page}
          perPage={perPage}
          hasNext={hasNext}
          rowCount={rows.length}
          />
        </div>
      </div>
    </ExpenseWorkspace>
  );
}
