"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Opening Expenses fresh (a refresh, signing in again, or a link from another page) shows the
 * current month instead of the month that was last open. Month changes made on this page are kept.
 */
export function ExpenseMonthReset() {
  const router = useRouter();
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("month")) return;
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const ref = document.referrer ? new URL(document.referrer) : null;
    const fromExpenses = ref !== null && ref.origin === url.origin && ref.pathname === "/expenses";
    if (nav?.type === "reload" || !fromExpenses) {
      url.searchParams.delete("month");
      router.replace(url.pathname + url.search);
    }
  }, [router]);
  return null;
}
