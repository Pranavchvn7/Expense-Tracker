"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { IconDots } from "@/components/icons";

// One "more actions" menu per record row. Plain <details>, so every action inside is still a
// normal form or link. It also closes when you click anywhere else or press Escape.
export function RowMenu({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    function onPointerDown(e: PointerEvent) {
      const menu = ref.current;
      if (menu?.open && !menu.contains(e.target as Node)) menu.open = false;
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && ref.current?.open) ref.current.open = false;
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <details ref={ref} className="row-menu" data-testid="row-menu">
      <summary className="row-menu-btn" aria-label="More actions" title="More actions">
        <IconDots />
      </summary>
      <div className="row-menu-panel">{children}</div>
    </details>
  );
}
