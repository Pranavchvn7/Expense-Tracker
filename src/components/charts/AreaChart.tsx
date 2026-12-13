import { monotonePath, niceMax } from "@/lib/chart-math";
import { formatCompact, formatMoney, monthLabel } from "@/lib/money";

const W = 960;
const H = 340;
const PAD = { top: 26, right: 118, bottom: 40, left: 64 };

/**
 * Cash flow: income and spending as two smooth lines over soft gradient areas, with dashed
 * gridlines and a value tag at the latest month. Server-rendered SVG; colours come from CSS classes.
 * Hovering a month (or tapping it) shows income, spending and what was left over.
 */
export function AreaChart({
  months,
  income,
  spent,
  currency,
}: {
  months: string[];
  income: number[];
  spent: number[];
  currency: string;
}) {
  const n = months.length;
  const max = niceMax(Math.max(...income, ...spent, 1));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const base = PAD.top + innerH;
  const x = (i: number) => PAD.left + (n === 1 ? innerW / 2 : (innerW * i) / (n - 1));
  const y = (v: number) => PAD.top + innerH - (v / max) * innerH;
  const pts = (arr: number[]) => arr.map((v, i) => ({ x: x(i), y: y(v) }));
  const incPts = pts(income);
  const spPts = pts(spent);
  const area = (p: { x: number; y: number }[]) =>
    p.length ? `${monotonePath(p)} L ${p[p.length - 1]!.x} ${base} L ${p[0]!.x} ${base} Z` : "";
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const labelStep = Math.ceil(n / 12); // long ranges: label every 2nd/3rd month
  const dotR = n > 18 ? 3 : 5;
  const colW = n > 1 ? innerW / (n - 1) : innerW;
  const hitX = (i: number) => (n === 1 ? PAD.left : x(i) - colW / 2);

  // Value tags at the latest month. The higher line's tag goes above its point and the other below,
  // so the two never sit on top of each other.
  const last = Math.max(n - 1, 0);
  const lastInc = income[last] ?? 0;
  const lastSp = spent[last] ?? 0;
  const lx = x(last);
  const liy = y(lastInc);
  const lsy = y(lastSp);
  const incAbove = liy <= lsy;
  const incTagY = incAbove ? liy - 18 : liy + 18;
  const spTagY = incAbove ? lsy + 18 : lsy - 18;

  return (
    <svg className="areachart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Income and spending over ${n} month${n === 1 ? "" : "s"}`}>
      <defs>
        <linearGradient id="grad-income" x1="0" y1="0" x2="0" y2="1">
          <stop className="stop-income" offset="0%" stopOpacity="0.32" />
          <stop className="stop-income" offset="100%" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="grad-spend" x1="0" y1="0" x2="0" y2="1">
          <stop className="stop-spend" offset="0%" stopOpacity="0.32" />
          <stop className="stop-spend" offset="100%" stopOpacity="0" />
        </linearGradient>
      </defs>
      {ticks.map((t) => (
        <g key={t}>
          <line className="grid-line" strokeDasharray="4 6" x1={PAD.left} x2={W - PAD.right} y1={y(t)} y2={y(t)} />
          <text className="axis-text" x={PAD.left - 12} y={y(t) + 4} textAnchor="end">{formatCompact(t, currency)}</text>
        </g>
      ))}
      <path className="area-fill" d={area(incPts)} fill="url(#grad-income)" />
      <path className="area-fill" d={area(spPts)} fill="url(#grad-spend)" />
      {/* pathLength=1 lets the CSS draw-in animate the line from nothing to full length. */}
      <path className="line-income" pathLength={1} d={monotonePath(incPts)} fill="none" strokeWidth="3" strokeLinecap="round" />
      <path className="line-spend" pathLength={1} d={monotonePath(spPts)} fill="none" strokeWidth="3" strokeLinecap="round" />
      {months.map((m, i) => {
        const inc = income[i] ?? 0;
        const sp = spent[i] ?? 0;
        const left = inc - sp;
        return (
          <g key={m}>
            {i % labelStep === 0 && <text className="axis-text" x={x(i)} y={H - 12} textAnchor="middle">{monthLabel(m, true)}</text>}
            <circle className="dot-income" cx={x(i)} cy={y(inc)} r={dotR} aria-hidden="true" />
            <circle className="dot-spend" cx={x(i)} cy={y(sp)} r={dotR} aria-hidden="true" />
            <rect className="hit-col" x={hitX(i)} y={PAD.top} width={colW} height={innerH}>
              <title>
                {[
                  monthLabel(m),
                  `Income: ${formatMoney(inc, currency)}`,
                  `Spent: ${formatMoney(sp, currency)}`,
                  left >= 0 ? `Left over: ${formatMoney(left, currency)}` : `Overspent by: ${formatMoney(-left, currency)}`,
                ].join("\n")}
              </title>
            </rect>
          </g>
        );
      })}
      {n > 0 && (
        <g className="end-tags">
          <rect className="tag-bg income" x={lx + 14} y={incTagY - 13} width={104} height={26} rx={13} />
          <text className="tag-text income" x={lx + 26} y={incTagY + 4}>{formatCompact(lastInc, currency)}</text>
          <rect className="tag-bg spend" x={lx + 14} y={spTagY - 13} width={104} height={26} rx={13} />
          <text className="tag-text spend" x={lx + 26} y={spTagY + 4}>{formatCompact(lastSp, currency)}</text>
        </g>
      )}
    </svg>
  );
}
