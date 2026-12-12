import { colorClass } from "@/lib/category-color";
import { formatMoney } from "@/lib/money";

const W = 560;
const ROW = 46;
const BAR_X = 0;
const BAR_W = W;

type Item = { label: string; value: number; color: number; count: number };

/**
 * By category on the dashboard: horizontal bars across most of the card, with the table of
 * expenses, amount and share beside them. Same colours as the category tags.
 */
export function CategoryBars({ items, currency }: { items: Item[]; currency: string }) {
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const data: { label: string; value: number; cls: string; count: number }[] =
    sorted.length <= 8
      ? sorted.map((i) => ({ label: i.label, value: i.value, cls: colorClass(i.color), count: i.count }))
      : [
          ...sorted.slice(0, 7).map((i) => ({ label: i.label, value: i.value, cls: colorClass(i.color), count: i.count })),
          {
            label: "Other",
            value: sorted.slice(7).reduce((a, b) => a + b.value, 0),
            cls: "c8",
            count: sorted.slice(7).reduce((a, b) => a + b.count, 0),
          },
        ];
  const total = data.reduce((a, b) => a + b.value, 0);
  const top = data[0]?.value ?? 0;
  const H = data.length * ROW + 8;

  return (
    <div className="cat-split">
      <div className="cat-bars">
        <svg className="hbars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Spending by category, total ${formatMoney(total, currency)}`}>
          {data.map((d, i) => {
            const y = i * ROW;
            const w = top > 0 ? Math.max((d.value / top) * BAR_W, 4) : 0;
            return (
              <g key={d.label}>
                <text className="hbar-label" x={BAR_X} y={y + 16}>{d.label}</text>
                <text className="hbar-amt" x={BAR_W} y={y + 16} textAnchor="end">{formatMoney(d.value, currency)}</text>
                <rect className="hbar-track" x={BAR_X} y={y + 24} width={BAR_W} height={12} rx={6} />
                <rect
                  className={`hbar ${d.cls}`}
                  x={BAR_X}
                  y={y + 24}
                  width={w}
                  height={12}
                  rx={6}
                >
                  <title>{`${d.label}: ${formatMoney(d.value, currency)}`}</title>
                </rect>
              </g>
            );
          })}
        </svg>
      </div>
      <div className="cat-table" data-testid="category-table">
        <div className="rows-head cols-cat" aria-hidden="true">
          <span>Category</span><span className="r">Expenses</span><span className="r">Amount</span><span className="r">Share</span>
        </div>
        <ul className="rows cols-cat hide-scroll">
          {data.map((d) => (
            <li key={d.label}>
              <span className="main"><i className={`dot ${d.cls}`} /><span className="nm">{d.label}</span></span>
              <span className="r">{d.count}</span>
              <span className="r amt">{formatMoney(d.value, currency)}</span>
              <span className="r muted">{total > 0 ? Math.round((d.value / total) * 100) : 0}%</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
