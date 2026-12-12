"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Horizontal slider. Each child is one slide. The previous and next buttons sit on the edges with no
// visible chrome, so they are invisible until focused; they scroll by most of the visible width.
// Touch and trackpad scrolling work as usual.
//
// autoplay (desktop only): moves to the next slide every `intervalMs` and loops back to the first.
// It pauses while the pointer is over the slider or a control inside it has focus, and it never runs
// for touch screens or for people who ask for reduced motion.
export function Slider({
  label,
  children,
  autoplay = false,
  intervalMs = 4000,
}: {
  label: string;
  children: ReactNode;
  autoplay?: boolean;
  intervalMs?: number;
}) {
  const track = useRef<HTMLDivElement>(null);
  const paused = useRef(false);

  const go = (dir: 1 | -1) => {
    const el = track.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.85, behavior: "smooth" });
  };

  useEffect(() => {
    const el = track.current;
    if (!autoplay || !el) return undefined;
    const canHover = window.matchMedia("(hover: hover)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!canHover || reduce) return undefined;
    const id = window.setInterval(() => {
      // Nothing to move between, or the user is looking at it: stay put.
      if (paused.current || document.hidden || el.scrollWidth <= el.clientWidth + 2) return;
      const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
      el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + el.clientWidth, behavior: "smooth" });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [autoplay, intervalMs]);

  const pause = () => {
    paused.current = true;
  };
  const resume = () => {
    paused.current = false;
  };

  return (
    <div className="slider" data-testid="slider" onMouseEnter={pause} onMouseLeave={resume} onFocus={pause} onBlur={resume}>
      <button type="button" className="slider-btn prev" onClick={() => go(-1)} aria-label={`Previous ${label}`} />
      <div className="slider-track" ref={track} tabIndex={0} aria-label={`${label} list`}>
        {children}
      </div>
      <button type="button" className="slider-btn next" onClick={() => go(1)} aria-label={`Next ${label}`} />
    </div>
  );
}
