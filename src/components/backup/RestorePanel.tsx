"use client";

import { useState, useTransition } from "react";
import { restoreFromBackup, type RestoreSummary } from "@/actions/backup";
import type { ActionResult } from "@/lib/errors";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/backup-crypto";
import { TABLE_KEYS, TABLE_LABELS, totalRecords } from "@/lib/backup-labels";

/**
 * Restores a backup. It replaces all current data, so the user must tick a box first. The summary
 * lists what was restored, or says that the restore failed and nothing was changed.
 */
export function RestorePanel() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult<RestoreSummary> | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    start(async () => {
      setResult(await restoreFromBackup(fd));
      form.reset();
    });
  }

  return (
    <div className="backup-stack" data-testid="restore-panel">
      <p className="muted">
        Restoring replaces everything in the app with the contents of the backup. Make a new backup first if you want to keep
        what is there now.
      </p>
      <form className="backup-stack" onSubmit={onSubmit}>
        <label>Backup file
          <input type="file" name="file" accept=".etbackup" required data-testid="restore-file" />
        </label>
        <label>Password for this backup
          <input type="password" name="password" autoComplete="off" minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} required />
        </label>
        <label className="backup-check">
          <input type="checkbox" name="confirm" value="yes" required data-testid="restore-confirm" />
          I understand this replaces all my current data.
        </label>
        <div className="backup-actions">
          <button className="btn" type="submit" disabled={pending} data-testid="restore-run">
            {pending ? "Restoring…" : "Restore backup"}
          </button>
        </div>
      </form>

      {result && result.ok && (
        <div className="notice" role="status" data-testid="restore-done">
          <strong>Restore complete: {totalRecords(result.data.counts)} records restored.</strong>{" "}
          The backup was made on {new Date(result.data.createdAt).toLocaleDateString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" })}.
          <ul className="src-list" data-testid="restore-counts">
            {TABLE_KEYS.map((k) => (
              <li key={k}><span>{TABLE_LABELS[k]}</span><span className="num">{result.data.counts[k]}</span></li>
            ))}
          </ul>
        </div>
      )}
      {result && !result.ok && (
        <div className="notice" role="alert" data-testid="restore-failed">
          <strong>Restore failed. Nothing was changed.</strong> {result.message}
        </div>
      )}
    </div>
  );
}
