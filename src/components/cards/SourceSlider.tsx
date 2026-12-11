"use client";

import { useEffect, useState, type ReactNode } from "react";

type Item = { label: string; count: number };

const svg = (children: ReactNode) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    {children}
  </svg>
);
const ICON_SOCIAL = svg(<><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.8" /></>);
const ICON_PEOPLE = svg(<><circle cx="9" cy="8" r="3" /><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" /><path d="M16 11a3 3 0 1 0 0-6M18 20c0-2.2-1-4-3-5" /></>);
const ICON_WEB = svg(<><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18" /></>);
const ICON_AD = svg(<><path d="M3 10v4l11 4V6z" /><path d="M14 9h3a3 3 0 0 1 0 6h-3" /><path d="M7 14l1.5 5" /></>);
const ICON_TAG = svg(<><path d="M3 12V4h8l10 10-8 8z" /><circle cx="7.5" cy="8.5" r="1.2" /></>);

/** One simple icon per lead source, chosen from its name. Unknown names get the tag icon. */
function iconFor(label: string): ReactNode {
  const s = label.toLowerCase();
  if (/insta|facebook|social|tiktok|youtube|linkedin|pinterest/.test(s)) return ICON_SOCIAL;
  if (/friend|family|refer|word|recommend|past client|repeat/.test(s)) return ICON_PEOPLE;
  if (/google|web|site|search|online|seo|email/.test(s)) return ICON_WEB;
  if (/ad|advert|flyer|paid|banner/.test(s)) return ICON_AD;
  return ICON_TAG;
}

const SLIDE_MS = 4000;

/**
 * Where clients come from, as one stat-sized card. It changes to the next source every few seconds,
 * pauses while hovered or focused, and stays still for reduced motion. Dots pick a source directly.
 */
export function SourceSlider({ items }: { items: Item[] }) {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const n = items.length;

  useEffect(() => {
    if (n < 2 || paused) return;
    if (typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => setI((c) => (c + 1) % n), SLIDE_MS);
    return () => window.clearInterval(t);
  }, [n, paused]);

  const total = items.reduce((sum, it) => sum + it.count, 0);
  const cur = items[n ? i % n : 0];

  return (
    <section
      className="card stat source-card"
      aria-label="Where clients come from"
      data-testid="client-sources"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="source-top">
        <span className="label">Where clients come from</span>
        {cur && <span className="source-icon">{iconFor(cur.label)}</span>}
      </div>
      {cur ? (
        <>
          <span className="value source-value" key={i}>{cur.count}</span>
          <span className="hint">{cur.label} · {total > 0 ? Math.round((cur.count * 100) / total) : 0}%</span>
          {n > 1 && (
            <div className="source-dots">
              {items.map((it, idx) => (
                <button
                  key={it.label}
                  type="button"
                  className={idx === i ? "on" : undefined}
                  aria-label={`Show ${it.label}`}
                  aria-current={idx === i ? "true" : undefined}
                  onClick={() => setI(idx)}
                />
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <span className="value">0</span>
          <span className="hint">No lead sources recorded yet</span>
        </>
      )}
    </section>
  );
}
