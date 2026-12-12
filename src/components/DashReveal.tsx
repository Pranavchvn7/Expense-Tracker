"use client";

import { useEffect, useRef } from "react";

/**
 * Scroll reveal for the dashboard. Each top-level section waits until it reaches the screen, then
 * plays its entrance and chart animations (bars grow, slices sweep, progress fills, figures count).
 * Sections added later, for example after a refresh, are picked up too. Without JavaScript, or
 * when reduced motion is on, everything shows at once.
 */
export function DashReveal() {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = marker.current?.parentElement;
    if (!root) return undefined;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const show = (el: Element) => el.classList.add("in-view");

    if (reduce || !("IntersectionObserver" in window)) {
      Array.from(root.children).forEach(show);
      return undefined;
    }

    // Arms the CSS that holds animations back until a section is in view.
    root.dataset.armed = "";
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) {
            show(e.target);
            io.unobserve(e.target);
          }
        }
      },
      { rootMargin: "0px 0px -6% 0px" },
    );
    const seen = new WeakSet<Element>();
    const watch = () => {
      for (const child of Array.from(root.children)) {
        if (child === marker.current || seen.has(child)) continue;
        seen.add(child);
        io.observe(child);
      }
    };
    watch();
    const mo = new MutationObserver(watch);
    mo.observe(root, { childList: true });

    return () => {
      mo.disconnect();
      io.disconnect();
      delete root.dataset.armed;
    };
  }, []);

  return <span ref={marker} hidden />;
}
