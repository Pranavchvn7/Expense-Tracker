"use client";

import { useRef, useState } from "react";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";

/** "2026-12" plus or minus months, always as YYYY-MM. */
function shift(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** "Dec 2026". Fixed to UTC and English so the server and the browser print the same text. */
function labelFor(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, 1)),
  );
}

/**
 * Month switcher for the expenses toolbar. The arrows and the month picker submit the enclosing
 * search form at once, so the list changes as soon as the month does.
 */
export function MonthStepper({ initial, max }: { initial: string; max: string }) {
  const [value, setValue] = useState(initial);
  const input = useRef<HTMLInputElement>(null);

  function go(next: string) {
    if (!next || next > max) return;
    setValue(next);
    if (input.current) {
      input.current.value = next;
      input.current.form?.requestSubmit();
    }
  }

  return (
    <div className="month-nav month-stepper" data-testid="month-stepper">
      <button type="button" aria-label="Previous month" onClick={() => go(shift(value, -1))}>
        <IconChevronLeft />
      </button>
      <label className="current month-pick" title="Choose a month">
        <span>{labelFor(value)}</span>
        <input
          ref={input}
          type="month"
          name="month"
          defaultValue={initial}
          max={max}
          aria-label="Month"
          onChange={(e) => go(e.currentTarget.value)}
        />
      </label>
      <button type="button" aria-label="Next month" onClick={() => go(shift(value, 1))} disabled={value >= max}>
        <IconChevronRight />
      </button>
    </div>
  );
}
