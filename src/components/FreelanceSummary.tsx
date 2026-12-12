import Link from "next/link";
import type { FreelanceSummary as Summary } from "@/lib/freelance-queries";
import { formatMoney } from "@/lib/money";
import { CountUp } from "@/components/CountUp";

/**
 * Freelance numbers for a period: used on the Dashboard and on Reports.
 * Each tile shows its headline first; the detail line fades in after a short pause (CSS only).
 */
export function FreelanceSummary({
  s,
  periodLabel,
  outstanding,
  testId,
}: {
  s: Summary;
  periodLabel: string;
  outstanding?: { count: number; totalMinor: number } | null;
  testId: string;
}) {
  const cur = s.currency;
  const costShare = s.receivedMinor > 0 ? Math.round((s.costsMinor * 100) / s.receivedMinor) : 0;
  // Hide the "still owed" tile when nothing is owed: it only uses space on the dashboard.
  const showOwed = !!outstanding && outstanding.totalMinor > 0;
  return (
    <div className="section stack" data-testid={testId}>
      <div className="card-head">
        <h2>Freelance work · {periodLabel}</h2>
      </div>
      <div className="grid stats">
        <div className="card stat income">
          <span className="label">Received from clients</span>
          <span className="value" data-testid="fl-received"><CountUp text={formatMoney(s.receivedMinor, cur)} /></span>
          <span>
            <span className="hint">{costShare}% went on job costs · {s.paymentCount} payment{s.paymentCount === 1 ? "" : "s"}</span>
          </span>
        </div>
        <div className="card stat spend">
          <span className="label">Job costs</span>
          <span className="value" data-testid="fl-costs"><CountUp text={formatMoney(s.costsMinor, cur)} /></span>
          <span>
            <span className="hint">{s.costCount} cost{s.costCount === 1 ? "" : "s"} on your jobs</span>
          </span>
        </div>
        <div className={`card stat ${s.profitMinor >= 0 ? "pos" : "neg"}`}>
          <span className="label">Profit</span>
          <span className="value" data-testid="fl-profit"><CountUp text={formatMoney(s.profitMinor, cur)} /></span>
          <span>
            <span className="hint">Received minus costs</span>
          </span>
        </div>
        <div className="card stat">
          <span className="label">Jobs</span>
          <span className="value" data-testid="fl-jobs"><CountUp text={`${s.jobsCompleted} done`} /></span>
          <span>
            <span className="hint">{s.jobsPending} booked or pending · {s.clientsHandled} client{s.clientsHandled === 1 ? "" : "s"}</span>
          </span>
        </div>
        {showOwed && outstanding && (
          <div className="card stat">
            <span className="label">Still owed to you</span>
            <span className="value" data-testid="fl-outstanding"><CountUp text={formatMoney(outstanding.totalMinor, cur)} /></span>
            <span>
              <span className="hint">
                <Link href="/jobs/due" data-testid="fl-due-link">{outstanding.count} job{outstanding.count === 1 ? "" : "s"} with a balance</Link>
              </span>
            </span>
          </div>
        )}
      </div>
      {s.services.length > 0 && (
        <div className="card panel" data-testid={`${testId}-services`}>
          <div className="card-head"><h2>Services</h2></div>
          <table className="responsive">
            <tbody>
              {s.services.map((c) => (
                <tr key={c.label}><td>{c.label}</td><td className="num">{c.count} job{c.count === 1 ? "" : "s"}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
