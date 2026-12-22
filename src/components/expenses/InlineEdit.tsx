"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { quickUpdateExpense } from "@/actions/expenses";
import { Select } from "@/components/Select";
import { PAYMENT_METHODS, paymentLabel } from "@/lib/payment-method";

/** Double-click the description to edit it. Enter or leaving the field saves; Escape cancels. */
export function EditableDescription({ id, value }: { id: string; value: string }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, start] = useTransition();
  const router = useRouter();
  // Stops the blur that follows Enter or Escape from saving a second time.
  const done = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // A click anywhere outside the field closes it and saves, the same as leaving the field.
  useEffect(() => {
    if (!editing) return;
    function onDown(e: PointerEvent) {
      const el = inputRef.current;
      if (el && !el.contains(e.target as Node)) save(el.value);
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing]);

  function save(raw: string) {
    done.current = true;
    setEditing(false);
    const next = raw.trim();
    if (!next || next === value) return;
    const fd = new FormData();
    fd.set("id", id);
    fd.set("description", next);
    setError(null);
    start(async () => {
      const r = await quickUpdateExpense(fd);
      if (r.ok) router.refresh();
      else setError(r.message);
    });
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        className="inline-input"
        defaultValue={value}
        maxLength={120}
        autoFocus
        aria-label="Description"
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            save(e.currentTarget.value);
          } else if (e.key === "Escape") {
            done.current = true;
            setEditing(false);
          }
        }}
        onBlur={(e) => {
          if (!done.current) save(e.currentTarget.value);
        }}
      />
    );
  }

  return (
    <>
      <span
        className={saving ? "nm editable is-saving" : "nm editable"}
        title="Double-click to edit"
        onDoubleClick={() => {
          done.current = false;
          setEditing(true);
        }}
      >
        {value}
      </span>
      {error && <span role="alert" className="inline-error">{error}</span>}
    </>
  );
}

/** Double-click the paid-with cell to choose a method right in the grid. Picking one saves it. */
export function EditablePaidWith({ id, value }: { id: string; value: string | null }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, start] = useTransition();
  const router = useRouter();
  const wrapRef = useRef<HTMLDivElement>(null);
  // A click outside the list closes it without changing the value.
  useEffect(() => {
    if (!editing) return;
    function onDown(e: PointerEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setEditing(false);
    }
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [editing]);

  function pick(next: string) {
    setEditing(false);
    if (next === (value ?? "")) return;
    const fd = new FormData();
    fd.set("id", id);
    fd.set("paymentMethod", next);
    setError(null);
    start(async () => {
      const r = await quickUpdateExpense(fd);
      if (r.ok) router.refresh();
      else setError(r.message);
    });
  }

  if (editing) {
    return (
      <div
        ref={wrapRef}
        className="inline-select"
        onKeyDown={(e) => {
          if (e.key === "Escape") setEditing(false);
        }}
        onBlur={(e) => {
          // Keep editing while focus moves between the parts of this control.
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setEditing(false);
        }}
      >
        <Select aria-label="Paid with" defaultValue={value ?? ""} onChange={(e) => pick(e.target.value)}>
          <option value="">Not set</option>
          {PAYMENT_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
        </Select>
      </div>
    );
  }

  return (
    <>
      <span className="editable" title="Double-click to change" onDoubleClick={() => setEditing(true)}>
        {value ? paymentLabel(value) : <span className="muted">—</span>}
      </span>
      {error && <span role="alert" className="inline-error">{error}</span>}
    </>
  );
}
