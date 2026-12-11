"use client";

import { useState } from "react";
import { IconDownload } from "@/components/icons";
import { Select } from "@/components/Select";

type Option = { id: string; label: string };

/**
 * A report form with a date range (client and income reports): a plain GET form. Only the fields
 * for the chosen period are rendered, so only those are sent. Only dates and ids go in the URL.
 */
export function ReportRangeForm({
  view,
  label,
  options,
  selectedId,
  period,
  month,
  year,
  from,
  to,
  maxMonth,
  maxDate,
  pdfHref,
}: {
  view: "client" | "income";
  label?: string;
  options?: Option[];
  selectedId?: string;
  period: "month" | "year" | "custom";
  month: string;
  year: string;
  from: string;
  to: string;
  maxMonth: string;
  maxDate: string;
  pdfHref?: string;
}) {
  const [p, setP] = useState(period);
  return (
    <form className="card stack report-form" action="/reports" method="get" data-testid={`report-form-${view}`}>
      <input type="hidden" name="view" value={view} />
      {options && label && (
        <label>
          {label}
          <Select name="client" defaultValue={selectedId ?? ""} required data-testid="report-client-select">
            <option value="" disabled>{options.length === 0 ? "No clients yet" : "Choose a client…"}</option>
            {options.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </Select>
        </label>
      )}
      <div className="row">
        <label>Period
          <Select name="period" value={p} onChange={(e) => setP(e.target.value as typeof p)} data-testid={`report-${view}-period`}>
            <option value="month">Month</option>
            <option value="year">Year</option>
            <option value="custom">Custom range</option>
          </Select>
        </label>
        {p === "month" && (
          <label>Month<input type="month" name="month" defaultValue={month} max={maxMonth} min="2000-01" required /></label>
        )}
        {p === "year" && (
          <label>Year<input type="number" name="year" defaultValue={year} min={2000} max={Number(maxMonth.slice(0, 4))} required /></label>
        )}
        {p === "custom" && (
          <>
            <label>From<input type="date" name="from" defaultValue={from} max={maxDate} min="2000-01-01" required /></label>
            <label>To<input type="date" name="to" defaultValue={to} max={maxDate} min="2000-01-01" required /></label>
          </>
        )}
      </div>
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
