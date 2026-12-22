"use client";

import {
  Children,
  isValidElement,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

/**
 * A custom listbox that stands in for <select>. It takes the same <option> children, renders a
 * hidden input with `name` so forms submit exactly what a native select would, and keeps the
 * keyboard model of a listbox (arrows, Home, End, Enter, Escape). `onChange` gets an event-like
 * object with `target.value`, so existing handlers keep working.
 *
 * `portal` draws the open list on document.body, placed under the button. Use it where the list
 * must float over a grid or a card that would otherwise paint on top of it. The list closes on
 * scroll or resize, because it does not move with the page.
 */

type Opt = { value: string; label: string; disabled: boolean };
export type SelectChangeEvent = { target: { value: string; name: string } };

function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(textOf).join("");
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return "";
}

function readOptions(children: ReactNode): Opt[] {
  const out: Opt[] = [];
  for (const child of Children.toArray(children)) {
    if (!isValidElement<{ value?: unknown; disabled?: boolean; children?: ReactNode }>(child)) continue;
    const p = child.props;
    const label = textOf(p.children);
    out.push({ value: p.value === undefined || p.value === null ? label : String(p.value), label, disabled: Boolean(p.disabled) });
  }
  return out;
}

export function Select({
  name,
  defaultValue,
  value,
  onChange,
  disabled,
  required,
  id,
  className,
  children,
  portal,
  "aria-label": ariaLabel,
  "data-testid": testId,
}: {
  name?: string;
  defaultValue?: string | number;
  value?: string | number;
  onChange?: (e: SelectChangeEvent) => void;
  disabled?: boolean;
  required?: boolean;
  id?: string;
  className?: string;
  children: ReactNode;
  portal?: boolean;
  "aria-label"?: string;
  "data-testid"?: string;
}) {
  const options = readOptions(children);
  const firstEnabled = options.find((o) => !o.disabled)?.value ?? options[0]?.value ?? "";
  const [inner, setInner] = useState<string>(defaultValue !== undefined ? String(defaultValue) : firstEnabled);
  const controlled = value !== undefined;
  const current = controlled ? String(value) : inner;
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const uid = useId();
  const selected = options.find((o) => o.value === current);
  const shown = selected?.label ?? options[0]?.label ?? "";

  // Close on a press outside (the portal list counts as inside), and move focus into the list when it opens.
  useEffect(() => {
    if (!open) return;
    function onPress(e: MouseEvent) {
      const t = e.target as Node;
      if (!rootRef.current?.contains(t) && !listRef.current?.contains(t)) setOpen(false);
    }
    document.addEventListener("mousedown", onPress);
    return () => document.removeEventListener("mousedown", onPress);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.focus();
  }, [open]);

  // Portal lists are placed under the button with direct DOM style changes (CSP-safe, no style attribute).
  useLayoutEffect(() => {
    if (!open || !portal) return;
    const btn = btnRef.current;
    const list = listRef.current;
    if (!btn || !list) return;
    const r = btn.getBoundingClientRect();
    list.style.top = `${r.bottom + 6}px`;
    list.style.left = `${r.left}px`;
    list.style.width = `${r.width}px`;
    // Follow the button while the page scrolls, instead of closing the list.
    const follow = () => {
      const b = btnRef.current;
      const l = listRef.current;
      if (!b || !l) return;
      const rr = b.getBoundingClientRect();
      l.style.top = `${rr.bottom + 6}px`;
      l.style.left = `${rr.left}px`;
      l.style.width = `${rr.width}px`;
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
    };
  }, [open, portal]);

  function openList() {
    if (disabled) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === current)));
    setOpen(true);
  }

  function pick(i: number) {
    const o = options[i];
    if (!o || o.disabled) return;
    if (!controlled) setInner(o.value);
    onChange?.({ target: { value: o.value, name: name ?? "" } });
    setOpen(false);
    btnRef.current?.focus();
  }

  function step(delta: number) {
    if (options.length === 0) return;
    let i = active;
    for (let n = 0; n < options.length; n++) {
      i = (i + delta + options.length) % options.length;
      const o = options[i];
      if (o && !o.disabled) break;
    }
    setActive(i);
  }

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "ArrowDown") { e.preventDefault(); step(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); step(-1); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); pick(active); }
    else if (e.key === "Escape") { e.preventDefault(); setOpen(false); btnRef.current?.focus(); }
    else if (e.key === "Tab") { setOpen(false); }
  }

  const list = open ? (
    <ul
      ref={listRef}
      id={`${uid}-list`}
      role="listbox"
      tabIndex={-1}
      className={portal ? "select-list select-list-fixed" : "select-list"}
      aria-activedescendant={`${uid}-${active}`}
      aria-label={ariaLabel}
      onKeyDown={onKeyDown}
    >
      {options.map((o, i) => (
        <li
          key={`${o.value}-${i}`}
          id={`${uid}-${i}`}
          role="option"
          aria-selected={o.value === current}
          aria-disabled={o.disabled || undefined}
          className={`select-opt${o.value === current ? " on" : ""}${i === active ? " active" : ""}${o.disabled ? " dis" : ""}`}
          onMouseEnter={() => !o.disabled && setActive(i)}
          onMouseDown={(e) => {
            e.preventDefault();
            pick(i);
          }}
        >
          {o.label}
        </li>
      ))}
    </ul>
  ) : null;

  return (
    <div className={`select${open ? " open" : ""}${className ? ` ${className}` : ""}`} ref={rootRef} data-testid={testId}>
      {name && <input type="hidden" name={name} value={current} />}
      <button
        ref={btnRef}
        type="button"
        id={id}
        className="select-btn"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-required={required || undefined}
        aria-label={ariaLabel}
        aria-controls={open ? `${uid}-list` : undefined}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
      >
        <span className="select-value">{shown}</span>
        <span className="select-caret" aria-hidden="true" />
      </button>
      {portal && list && typeof document !== "undefined" ? createPortal(list, document.body) : list}
    </div>
  );
}
