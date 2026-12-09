import type { ReactNode } from "react";

/**
 * A card that folds away. Built on native <details>, so it works without JavaScript and needs no
 * inline styles (the CSP forbids them). The heading row stays visible when closed; `actions` sit at its right.
 */
export function CollapsibleCard({
  title,
  actions,
  children,
  id,
  testId,
  className = "",
  defaultOpen = true,
}: {
  title: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  id?: string;
  testId?: string;
  className?: string;
  defaultOpen?: boolean;
}) {
  return (
    <details id={id} className={`card section collapsible ${className}`.trim()} open={defaultOpen} data-testid={testId}>
      <summary className="collapsible-head">
        <h2 className="collapsible-title">{title}</h2>
        {actions}
      </summary>
      <div className="collapsible-body">{children}</div>
    </details>
  );
}
