import { Slider } from "@/components/Slider";
import { CountUp } from "@/components/CountUp";
import { CardHead } from "@/components/cards/CardHead";
import { formatMoney } from "@/lib/money";

/**
 * Dashboard version of "Largest expenses": the five biggest, one at a time in a slider that moves
 * on its own on desktop. Reports keep the plain list (TopExpensesCard).
 */
export function LargestExpenses({
  rows,
  currency,
}: {
  rows: { description: string; sub: string; amountMinor: number }[];
  currency: string;
}) {
  const top = rows.slice(0, 5);
  const largest = top.reduce((m, r) => Math.max(m, r.amountMinor), 0);
  return (
    <>
      <CardHead title="Largest expenses" />
      {top.length === 0 ? (
        <p className="muted">No expenses in this period.</p>
      ) : (
        <Slider label="largest expense" autoplay>
          {top.map((t, i) => (
            <div key={i} className="slide rank-slide" data-testid="largest-slide">
              <div className="rank-head">
                <span className="rank" aria-hidden="true">{i + 1}</span>
                <span className="muted sub">Largest · {i + 1} of {top.length}</span>
              </div>
              <span className="nm-plain rank-name">{t.description}</span>
              <span className="sub">{t.sub}</span>
              <span className="pw-amount"><CountUp text={formatMoney(t.amountMinor, currency)} /></span>
              {/* <progress> instead of a styled div: the CSP forbids inline style attributes. */}
              <progress max={largest || 1} value={t.amountMinor} aria-label={`${t.description} compared with the largest expense`} />
            </div>
          ))}
        </Slider>
      )}
    </>
  );
}
