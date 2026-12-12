"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

// The server renders the final text, so it is right without JavaScript and for screen readers.
// On the client the number counts up from zero to that value. Currency symbols, suffixes and the
// number of decimals are kept from the server text; only the digits move.
const PARTS = /^(\D*?)(\d[\d,]*)(\.\d+)?(.*)$/s;
const useIsoLayout = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function CountUp({ text, duration = 900 }: { text: string; duration?: number }) {
  // A new key for each text, so a changed figure (another month) starts its own count.
  return <CountUpInner key={text} text={text} duration={duration} />;
}

function CountUpInner({ text, duration }: { text: string; duration: number }) {
  const ref = useRef<HTMLSpanElement>(null);

  useIsoLayout(() => {
    const el = ref.current;
    const m = PARTS.exec(text);
    if (!el || !m || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const [, pre = "", numRaw = "", dec = "", post = ""] = m;
    const target = Number(`${numRaw.replace(/,/g, "")}${dec}`);
    if (!Number.isFinite(target)) return undefined;
    const decimals = dec ? dec.length - 1 : 0;
    const fmt = new Intl.NumberFormat(undefined, { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    const show = (v: number) => {
      el.textContent = `${pre}${fmt.format(v)}${post}`;
    };
    // Start at zero before the first paint, so the final figure never flashes.
    show(0);
    let frame = 0;
    let started = false;
    const run = () => {
      if (started) return;
      started = true;
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.min(1, (now - start) / duration);
        show(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) frame = requestAnimationFrame(tick);
        else el.textContent = text;
      };
      frame = requestAnimationFrame(tick);
    };
    // Count only once the figure is on screen, so a figure lower down the page counts as you scroll to it.
    let io: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            io?.disconnect();
            run();
          }
        },
        { threshold: 0.5 },
      );
      io.observe(el);
    } else {
      run();
    }
    return () => {
      io?.disconnect();
      cancelAnimationFrame(frame);
      el.textContent = text;
    };
  }, [text, duration]);

  return <span ref={ref}>{text}</span>;
}
