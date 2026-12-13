"use client";

import { useEffect, useRef, type ReactNode } from "react";

// Horizontal slider. Each child is one slide. The previous and next buttons sit on the edges with no
// visible chrome, so they are invisible until focused; they scroll by most of the visible width.
// Touch and trackpad scrolling work as usual.
//
// autoplay: moves to the next slide every `intervalMs` and loops back to the first, on desktop and
// touch screens alike. It pauses while the pointer is over the slider, a finger is on it, or a control
// inside it has focus, and it never runs for people who ask for reduced motion.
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
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return undefined;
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
  // On touch screens, wait a moment after the finger lifts so the slide the person just swiped to stays put.
  const resumeSoon = () => {
    window.setTimeout(resume, 2500);
  };

  return (
    <div
      className="slider"
      data-testid="slider"
      onMouseEnter={pause}
      onMouseLeave={resume}
      onFocus={pause}
      onBlur={resume}
      onTouchStart={pause}
      onTouchEnd={resumeSoon}
    >
      <button type="button" className="slider-btn prev" onClick={() => go(-1)} aria-label={`Previous ${label}`} />
      <div className="slider-track" ref={track} tabIndex={0} aria-label={`${label} list`}>
        {children}
      </div>
      <button type="button" className="slider-btn next" onClick={() => go(1)} aria-label={`Next ${label}`} />
    </div>
  );
}
