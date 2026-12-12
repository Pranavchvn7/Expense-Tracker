"use client";

import type { ReactNode } from "react";
import { Slider } from "@/components/Slider";
import { CountUp } from "@/components/CountUp";

export type PaidWithItem = {
  method: string | null;
  label: string;
  count: number;
  valueText: string;
  share: number; // percent of the month's spending, 0-100
};

// One simple line icon per payment method. Unknown or unset methods use the "other" dots.
const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    {children}
  </svg>
);
const ICONS: Record<string, ReactNode> = {
  CASH: svg(<><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9.5v0M18 14.5v0" /></>),
  CREDIT_CARD: svg(<><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></>),
  DEBIT_CARD: svg(<><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4M14 15h3" /></>),
  UPI: svg(<><rect x="6" y="2" width="12" height="20" rx="2.5" /><path d="M11 18h2" /></>),
  BANK_TRANSFER: svg(<><path d="M3 9.5 12 4l9 5.5" /><path d="M5 10v7M10 10v7M14 10v7M19 10v7M3 20h18" /></>),
  WALLET: svg(<><path d="M3 7.5h15a3 3 0 0 1 3 3V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /><path d="M16 13.5h3" /></>),
};
const OTHER_ICON = svg(<><circle cx="6" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="18" cy="12" r="1.6" /></>);

/**
 * Paid with: every payment method this month in one horizontal slider. On desktop it moves
 * on its own and loops; on touch screens it is swiped as usual.
 */
export function PaidWithCarousel({ items }: { items: PaidWithItem[] }) {
  return (
    <Slider label="payment method" autoplay>
      {items.map((x, idx) => (
        <div key={`${x.method ?? "none"}-${idx}`} className="slide pw-slide" data-testid="paid-with-slide">
          <div className="pw-row">
            <span className="pw-icon">{(x.method && ICONS[x.method]) || OTHER_ICON}</span>
            <div className="pw-text">
              <strong>{x.label}</strong>
              <span className="pw-amount"><CountUp text={x.valueText} /></span>
              <span className="muted sub">
                {x.count} expense{x.count === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          {/* <progress> instead of a styled div: the CSP forbids inline style attributes. */}
          <progress max={100} value={x.share} aria-label={`${x.label}: ${x.share}% of spending`} />
          <span className="muted sub">{x.share}% of spending this month</span>
        </div>
      ))}
    </Slider>
  );
}
