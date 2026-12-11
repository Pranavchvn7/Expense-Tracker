import type { ReactNode } from "react";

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

/** Where clients come from: a horizontal row of slides, one per source, that the user swipes or scrolls. */
export function SourceSlider({ items }: { items: Item[] }) {
  const total = items.reduce((n, i) => n + i.count, 0);
  return (
    <section className="card source-slider" aria-label="Where clients come from" data-testid="client-sources">
      <div className="source-head">
        <span className="label">Where clients come from</span>
        {total > 0 && <span className="hint">{total} active</span>}
      </div>
      {items.length === 0 ? (
        <p className="muted">No lead sources recorded yet.</p>
      ) : (
        <ul className="source-track">
          {items.map((i) => (
            <li key={i.label} className="source-slide">
              <span className="source-icon">{iconFor(i.label)}</span>
              <span className="source-name">{i.label}</span>
              <span className="source-count">{i.count}</span>
              <span className="muted">{total > 0 ? Math.round((i.count * 100) / total) : 0}% of clients</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
