import Link from "next/link";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";

type Props = {
  /** Month shown in the middle, e.g. "Dec 2026". */
  label: string;
  prevHref?: string;
  nextHref?: string;
  /** The next arrow is unavailable (for example, the current month is the latest allowed). */
  nextDisabled?: boolean;
  /** The page does not use the month. Arrows are greyed out and do nothing. */
  inert?: boolean;
};

/** Month switcher shared by every page that uses a month. Fixed top right on desktop (see globals.css). */
export function MonthNav({ label, prevHref, nextHref, nextDisabled = false, inert = false }: Props) {
  if (inert) {
    return (
      <div className="month-nav top-month is-inert" aria-label="Month (not used on this page)">
        <span className="nav-btn" aria-disabled="true"><IconChevronLeft /></span>
        <span className="current">{label}</span>
        <span className="nav-btn" aria-disabled="true"><IconChevronRight /></span>
      </div>
    );
  }
  return (
    <div className="month-nav top-month" aria-label="Choose month">
      {prevHref ? (
        <Link href={prevHref} aria-label="Previous month"><IconChevronLeft /></Link>
      ) : (
        <span className="nav-btn" aria-disabled="true"><IconChevronLeft /></span>
      )}
      <span className="current">{label}</span>
      {nextHref && !nextDisabled ? (
        <Link href={nextHref} aria-label="Next month"><IconChevronRight /></Link>
      ) : (
        <span className="nav-btn" aria-disabled="true"><IconChevronRight /></span>
      )}
    </div>
  );
}
