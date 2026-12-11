import { ImportForm } from "@/components/ImportForm";
import { monthLabel } from "@/lib/money";
import { MonthNav } from "@/components/MonthNav";
import { CollapsibleCard } from "@/components/cards/CollapsibleCard";
import { getUserCurrency, getUserPrefs, getUserToday } from "@/lib/preferences";
import { IconDownload } from "@/components/icons";

type ExportRow = { label: string; href: string };

export default async function ImportPage() {
  const [currency, prefs, today] = await Promise.all([getUserCurrency(), getUserPrefs(), getUserToday()]);
  const freelance = prefs.workMode !== "SALARIED";

  // Plain <a> links, not <Link>: prefetching a download would count against the export limit.
  const exports: ExportRow[] = [
    { label: `Expenses · ${monthLabel(today.month)}`, href: `/expenses/export?month=${today.month}` },
    { label: "Expenses · all", href: "/expenses/export?all=1" },
    { label: `Income · ${monthLabel(today.month)}`, href: `/income/export?month=${today.month}` },
    { label: "Income · all", href: "/income/export?all=1" },
    ...(freelance
      ? [
          { label: "Jobs · all", href: "/jobs/export" },
          { label: "Clients · all", href: "/clients/export" },
        ]
      : []),
  ];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Import &amp; export</h1>
          <p>Bring in a bank or spreadsheet file, or download your records as CSV.</p>
        </div>
        <MonthNav label={monthLabel(today.month)} inert />
      </div>

      <CollapsibleCard title="Import from CSV" testId="import-card">
        <ImportForm currency={currency} />
      </CollapsibleCard>

      <CollapsibleCard title="Export to CSV" testId="export-card">
        <p className="muted">Each download is a CSV file you can open in Excel or Google Sheets.</p>
        <ul className="src-list" data-testid="export-list">
          {exports.map((x) => (
            <li key={x.href}>
              <span>{x.label}</span>
              <a className="btn soft small" href={x.href} download data-testid="export-download">
                <IconDownload />Download
              </a>
            </li>
          ))}
        </ul>
      </CollapsibleCard>

      <CollapsibleCard title="File format" defaultOpen={false} actions={<a className="btn soft small" href="/sample-import.csv" download>Download sample CSV</a>}>
        <ol className="steps">
          <li>
            <strong>Add column names in the first row.</strong> You need <strong>Date</strong>, <strong>Description</strong>
            {" "}(<strong>Source</strong> for income) and <strong>Amount</strong>. <strong>Category</strong> and <strong>Note</strong> are optional.
          </li>
          <li>
            <strong>Use positive amounts</strong> such as <code>1,234.50</code>. Rows with negative or zero amounts are skipped.
          </li>
          <li>
            <strong>Check the currency.</strong> Everything is saved in your currency ({currency}); no conversion is done.
          </li>
          <li>
            <strong>Keep files small.</strong> Up to 1,000 rows and about 80 KB per file.
          </li>
          <li>
            <strong>Import twice safely.</strong> Rows that already exist (same date, amount and text) are skipped.
          </li>
        </ol>
        <p className="muted">Files exported from this app (Expenses &gt; CSV) import as they are.</p>
      </CollapsibleCard>
    </>
  );
}
