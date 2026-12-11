import Link from "next/link";

export type ReportView = "period" | "income" | "client" | "job";

const TABS: { view: ReportView; label: string; href: string; freelanceOnly: boolean }[] = [
  { view: "period", label: "Period report", href: "/reports", freelanceOnly: false },
  { view: "income", label: "Income report", href: "/reports?view=income", freelanceOnly: false },
  { view: "client", label: "Client report", href: "/reports?view=client", freelanceOnly: true },
  { view: "job", label: "Job report", href: "/reports?view=job", freelanceOnly: true },
];

/** The report types. Client and job reports are only shown for freelance accounts. */
export function ReportTabs({ view, freelance }: { view: ReportView; freelance: boolean }) {
  return (
    <nav className="report-tabs" aria-label="Report type">
      {TABS.filter((t) => freelance || !t.freelanceOnly).map((t) => (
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
