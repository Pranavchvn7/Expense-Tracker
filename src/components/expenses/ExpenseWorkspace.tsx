"use client";

import { createContext, useContext, useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { bulkDeleteExpenses, bulkSetReconciled } from "@/actions/expenses";
import { IconCard, IconCheck, IconPlus, IconTrash } from "@/components/icons";

export type Panel = "add" | "paid" | "filter";

const PANEL_TITLE: Record<Panel, string> = {
  add: "Add an expense",
  paid: "Paid with",
  filter: "Filter expenses",
};
const PANEL_ID: Record<Panel, string> = {
  add: "add-expense",
  paid: "expense-paid",
  filter: "expense-filter-panel",
};

type Ctx = {
  panel: Panel | null;
  toggle: (p: Panel) => void;
  close: () => void;
  rowIds: string[];
  selected: Set<string>;
  toggleRow: (id: string) => void;
  selectAll: (on: boolean) => void;
  clearSelection: () => void;
};

const WorkspaceCtx = createContext<Ctx | null>(null);

function useWorkspace(): Ctx {
  const c = useContext(WorkspaceCtx);
  if (!c) throw new Error("Expense controls must be used inside ExpenseWorkspace");
  return c;
}

/**
 * The expenses page shell. Paid with, Add expense and Filter each open one panel above the list.
 * Clicking the open button again, its Close button, or pressing Escape closes it. Panels stay
 * mounted while hidden, so a filter form keeps every value when you search.
 */
export function ExpenseWorkspace({
  title,
  subtitle,
  openToken,
  initialPanel,
  rowIds,
  addPanel,
  paidPanel,
  toolbar,
  children,
}: {
  title: string;
  subtitle: ReactNode;
  /** Changes when the URL asks for the add panel again (for example a "Copy" link). */
  openToken: string;
  initialPanel: Panel | null;
  rowIds: string[];
  addPanel: ReactNode;
  paidPanel: ReactNode;
  /** The search form. The Filter panel sits inside it, so its fields submit with the search. */
  toolbar: ReactNode;
  children: ReactNode;
}) {
  const [panel, setPanel] = useState<Panel | null>(initialPanel);
  const [picked, setPicked] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    if (initialPanel) setPanel(initialPanel);
    // Only react to a new request from the URL, not to every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openToken]);

  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPanel(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [panel]);

  // Only rows still on screen count as selected, so a filter change cannot leave stale ids behind.
  const onScreen = new Set(rowIds);
  const selected = new Set([...picked].filter((id) => onScreen.has(id)));

  const value: Ctx = {
    panel,
    toggle: (p) => setPanel((prev) => (prev === p ? null : p)),
    close: () => setPanel(null),
    rowIds,
    selected,
    toggleRow: (id) =>
      setPicked((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      }),
    selectAll: (on) => setPicked(on ? new Set(rowIds) : new Set()),
    clearSelection: () => setPicked(new Set()),
  };

  return (
    <WorkspaceCtx.Provider value={value}>
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
        <div className="actions expense-actions">
          <PanelButton panel="paid" className="btn soft small">
            <IconCard />
            Paid with
          </PanelButton>
          <PanelButton panel="add" className="btn small">
            <IconPlus />
            Add expense
          </PanelButton>
        </div>
      </div>

      {/* Starting a search (typing in it, or submitting) closes whichever panel is open, so results show. */}
      <div
        onSubmit={() => setPanel(null)}
        onChange={(e) => {
          if ((e.target as HTMLInputElement).name === "q") setPanel(null);
        }}
      >
        {toolbar}
      </div>
      <PanelSection panel="add">{addPanel}</PanelSection>
      <PanelSection panel="paid">{paidPanel}</PanelSection>

      {children}
      <BulkBar />
    </WorkspaceCtx.Provider>
  );
}

/** Opens or closes one panel. The pressed state is announced with aria-expanded. */
export function PanelButton({
  panel,
  className,
  badge,
  children,
}: {
  panel: Panel;
  className: string;
  badge?: number;
  children: ReactNode;
}) {
  const { panel: open, toggle } = useWorkspace();
  const active = open === panel;
  return (
    <button
      type="button"
      className={active ? `${className} is-open` : className}
      aria-expanded={active}
      aria-controls={PANEL_ID[panel]}
      data-testid={`panel-toggle-${panel}`}
      onClick={() => toggle(panel)}
    >
      {children}
      {badge ? <span className="count-badge" aria-label={`${badge} filters active`}>{badge}</span> : null}
    </button>
  );
}

/** One panel body. Hidden unless it is the open panel. Its fields stay in the DOM when hidden. */
export function PanelSection({ panel, children }: { panel: Panel; children: ReactNode }) {
  const { panel: open, close } = useWorkspace();
  return (
    <section
      id={PANEL_ID[panel]}
      className="expense-panel"
      aria-label={PANEL_TITLE[panel]}
      data-testid={`panel-${panel}`}
      hidden={open !== panel}
    >
      <div className="expense-panel-head">
        <strong>{PANEL_TITLE[panel]}</strong>
        <button type="button" className="btn ghost small" onClick={close}>
          Close
        </button>
      </div>
      {children}
    </section>
  );
}

/** Row checkbox. The id is the expense id; the selection lives in the workspace. */
export function RowSelect({ id, label }: { id: string; label: string }) {
  const { selected, toggleRow } = useWorkspace();
  return (
    <input
      type="checkbox"
      checked={selected.has(id)}
      onChange={() => toggleRow(id)}
      aria-label={`Select ${label}`}
      data-testid="expense-select"
    />
  );
}

/** Header checkbox: selects every row on this page, or clears them. Shows a dash when some are picked. */
export function SelectAll() {
  const { rowIds, selected, selectAll } = useWorkspace();
  const all = rowIds.length > 0 && selected.size === rowIds.length;
  const some = selected.size > 0 && !all;
  return (
    <input
      type="checkbox"
      checked={all}
      ref={(el) => {
        if (el) el.indeterminate = some;
      }}
      onChange={() => selectAll(!all)}
      aria-label="Select all expenses on this page"
      data-testid="expense-select-all"
    />
  );
}

function BulkBar() {
  const { selected, clearSelection } = useWorkspace();
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const ids = [...selected];

  // Hooks above; nothing is rendered until something is ticked.
  if (ids.length === 0) return null;

  const formFor = (extra: Record<string, string> = {}) => {
    const fd = new FormData();
    for (const id of ids) fd.append("id", id);
    for (const [k, v] of Object.entries(extra)) fd.append(k, v);
    return fd;
  };

  const run = (action: (fd: FormData) => Promise<{ ok: boolean; message?: string }>, fd: FormData) => {
    setError(null);
    start(async () => {
      try {
        const r = await action(fd);
        if (r.ok) {
          clearSelection();
          router.refresh();
        } else {
          setError(r.message ?? "Something went wrong");
        }
      } catch {
        setError("Something went wrong");
      }
    });
  };

  const remove = () => {
    const word = ids.length === 1 ? "expense" : "expenses";
    if (!window.confirm(`Delete ${ids.length} ${word}? This cannot be undone.`)) return;
    run(bulkDeleteExpenses, formFor());
  };

  return (
    <div className="bulk-bar" role="region" aria-label="Selected expenses" data-testid="bulk-bar">
      <strong>{ids.length} selected</strong>
      <button type="button" className="btn small" disabled={pending} onClick={() => run(bulkSetReconciled, formFor({ reconciled: "1" }))}>
        <IconCheck />
        Match
      </button>
      <button type="button" className="btn danger small" disabled={pending} onClick={remove}>
        <IconTrash />
        Delete
      </button>
      <button type="button" className="btn ghost small" disabled={pending} onClick={clearSelection} aria-label="Clear selection">
        ×
      </button>
      {error && <span role="alert" className="bulk-error">{error}</span>}
    </div>
  );
}
