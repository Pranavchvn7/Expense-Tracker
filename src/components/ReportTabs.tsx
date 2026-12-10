import Link from "next/link";

export type ReportView = "period" | "client" | "job";

const TABS: { view: ReportView; label: string; href: string }[] = [
  { view: "period", label: "Period report", href: "/reports" },
  { view: "client", label: "Client report", href: "/reports?view=client" },
  { view: "job", label: "Job report", href: "/reports?view=job" },
];

/** The three report types. Each opens its own form below. */
export function ReportTabs({ view }: { view: ReportView }) {
  return (
    <nav className="report-tabs" aria-label="Report type">
      {TABS.map((t) => (
        <Link
          key={t.view}
          href={t.href}
          className="report-tab"
          aria-current={t.view === view ? "page" : undefined}
          data-testid={`report-tab-${t.view}`}
        >
          {t.label}
        </Link>
      ))}
    </nav>
  );
}
