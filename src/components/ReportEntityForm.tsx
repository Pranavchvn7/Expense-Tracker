import { IconDownload } from "@/components/icons";
import { Select } from "@/components/Select";

type Option = { id: string; label: string };

/**
 * Client or job report form: a plain GET form with one dropdown, Show report, and Download PDF
 * (shown once a client or job is chosen). Only the id travels in the URL.
 */
export function ReportEntityForm({
  view,
  options,
  selectedId,
  pdfHref,
}: {
  view: "client" | "job";
  options: Option[];
  selectedId?: string;
  pdfHref?: string;
}) {
  const label = view === "client" ? "Client" : "Job";
  return (
    <form className="card stack report-form" action="/reports" method="get" data-testid={`report-form-${view}`}>
      <input type="hidden" name="view" value={view} />
      <label>
        {label}
        <Select name={view} defaultValue={selectedId ?? ""} required data-testid={`report-${view}-select`}>
          <option value="" disabled>{options.length === 0 ? `No ${view}s yet` : `Choose a ${view}…`}</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </Select>
      </label>
      <div className="actions">
        <button className="btn" type="submit" data-testid={`report-${view}-show`}>Show report</button>
        {pdfHref && (
          // Plain <a>, not <Link>: prefetching would generate the PDF and use up the rate limit.
          <a className="btn soft" href={pdfHref} data-testid={`report-${view}-pdf`}><IconDownload />Download PDF</a>
        )}
      </div>
    </form>
  );
}
