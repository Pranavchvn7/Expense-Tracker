import { colorClass } from "@/lib/category-color";
import { formatMoney } from "@/lib/money";

const W = 560;
const ROW = 46;

type Item = { label: string; value: number; color: number; count: number };

/**
 * By category on the dashboard: one horizontal bar per category, scaled to the biggest, with the
 * amount above each bar. Same colours as the category tags. The donut beside it gives the shares.
 */
export function CategoryBars({ items, currency }: { items: Item[]; currency: string }) {
  const sorted = items.filter((i) => i.value > 0).sort((a, b) => b.value - a.value);
  const data: { label: string; value: number; cls: string }[] =
    sorted.length <= 8
      ? sorted.map((i) => ({ label: i.label, value: i.value, cls: colorClass(i.color) }))
      : [
          ...sorted.slice(0, 7).map((i) => ({ label: i.label, value: i.value, cls: colorClass(i.color) })),
          { label: "Other", value: sorted.slice(7).reduce((a, b) => a + b.value, 0), cls: "c8" },
        ];
  const total = data.reduce((a, b) => a + b.value, 0);
  const top = data[0]?.value ?? 0;
  const H = data.length * ROW + 8;

  return (
    <div className="cat-bars">
      <svg className="hbars" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Spending by category, total ${formatMoney(total, currency)}`}>
        {data.map((d, i) => {
          const y = i * ROW;
          const w = top > 0 ? Math.max((d.value / top) * W, 4) : 0;
          return (
            <g key={d.label}>
              <text className="hbar-label" x={0} y={y + 16}>{d.label}</text>
              <text className="hbar-amt" x={W} y={y + 16} textAnchor="end">{formatMoney(d.value, currency)}</text>
              <rect className="hbar-track" x={0} y={y + 24} width={W} height={12} rx={6} />
              <rect className={`hbar ${d.cls} d${i + 1}`} x={0} y={y + 24} width={w} height={12} rx={6}>
                <title>{`${d.label}: ${formatMoney(d.value, currency)} (${total > 0 ? Math.round((d.value / total) * 100) : 0}%)`}</title>
              </rect>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
