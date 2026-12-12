import { donutSlices } from "@/lib/chart-math";
import { colorClass } from "@/lib/category-color";
import { formatMoney } from "@/lib/money";

const R = 42;
const C = 2 * Math.PI * R;

type Item = { label: string; value: number; color: number; count?: number };

/**
 * Server-rendered SVG donut. A category keeps the colour stored on it, so the same colour
 * appears on its tags everywhere. Small categories beyond the top seven fold into grey "Other".
 * split: the chart on one side and a table (expenses, amount, share) on the other.
 */
export function DonutChart({ items, currency, split = false }: { items: Item[]; currency: string; split?: boolean }) {
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const data: { label: string; value: number; cls: string; count: number }[] =
    sorted.length <= 8
      ? sorted.map((i) => ({ label: i.label, value: i.value, cls: colorClass(i.color), count: i.count ?? 0 }))
      : [
          ...sorted.slice(0, 7).map((i) => ({ label: i.label, value: i.value, cls: colorClass(i.color), count: i.count ?? 0 })),
          {
            label: "Other",
            value: sorted.slice(7).reduce((a, b) => a + b.value, 0),
            cls: "c8",
            count: sorted.slice(7).reduce((a, b) => a + (b.count ?? 0), 0),
          },
        ];
  const total = data.reduce((a, b) => a + b.value, 0);
  const slices = donutSlices(data.map((d) => d.value), C);

  const svg = (
    <svg className="donut" viewBox="0 0 100 100" role="img" aria-label={`Spending by category, total ${formatMoney(total, currency)}`}>
      <circle className="track" cx="50" cy="50" r={R} strokeWidth="13" />
      <g transform="rotate(-90 50 50)">
        {slices.map((s, i) => (
          <circle
            key={i}
            className={`slice ${data[i]?.cls}`}
            cx="50"
            cy="50"
            r={R}
            strokeWidth="13"
            strokeDasharray={`${Math.max(s.dash - 0.8, 0.01)} ${C}`}
            strokeDashoffset={s.offset}
          >
            <title>{`${data[i]?.label}: ${formatMoney(s.value, currency)}`}</title>
          </circle>
        ))}
      </g>
      <text className="centre-num" x="50" y="50">{data.length}</text>
      <text className="centre-sub" x="50" y="62">{data.length === 1 ? "category" : "categories"}</text>
    </svg>
  );

  if (split) {
    return (
      <div className="donut-split">
        {svg}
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
                <span className="r muted">{Math.round((d.value / total) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    );
  }

  return (
    <div className="donut-wrap">
      {svg}
      <ul className="rows cols-legend limit5 hide-scroll">
        {data.map((d) => (
          <li key={d.label}>
            <span className="main"><i className={`dot ${d.cls}`} /><span className="nm">{d.label}</span></span>
            <span className="r amt">{formatMoney(d.value, currency)}</span>
            <span className="r muted">{Math.round((d.value / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
