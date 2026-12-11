"use client";

import { useState, useTransition } from "react";
import { createBackupFile, type BackupFile } from "@/actions/backup";
import type { ActionResult } from "@/lib/errors";
import { PASSWORD_MIN, PASSWORD_MAX } from "@/lib/backup-crypto";
import { TABLE_KEYS, TABLE_LABELS, totalRecords } from "@/lib/backup-labels";

function download(f: BackupFile) {
  const binary = atob(f.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: "application/octet-stream" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = f.filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Makes the encrypted backup. The file is downloaded as soon as it is ready; the password is never stored. */
export function BackupPanel() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult<BackupFile> | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    start(async () => {
      const r = await createBackupFile(fd);
      setResult(r);
      if (r.ok) {
        download(r.data);
        form.reset();
      }
    });
  }

  return (
    <div className="backup-stack" data-testid="backup-panel">
      <p className="muted">
        The backup holds all your records and settings. It is encrypted with the password you choose. Keep the file and the
        password somewhere safe: without the password the file cannot be opened.
      </p>
      <form className="backup-stack" onSubmit={onSubmit}>
        <div className="backup-pair">
          <label>Password
            <input type="password" name="password" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} required />
          </label>
          <label>Confirm password
            <input type="password" name="confirm" autoComplete="new-password" minLength={PASSWORD_MIN} maxLength={PASSWORD_MAX} required />
          </label>
        </div>
        <p className="muted">At least {PASSWORD_MIN} characters.</p>
        <div className="backup-actions">
          <button className="btn" type="submit" disabled={pending} data-testid="backup-create">
            {pending ? "Making backup…" : "Make backup"}
          </button>
        </div>
      </form>

      {result && result.ok && (
        <div className="notice" role="status" data-testid="backup-done">
          <strong>Backup saved: {totalRecords(result.data.counts)} records.</strong>{" "}
          The file is downloading. If it did not start, make the backup again.
          <ul className="src-list" data-testid="backup-counts">
            {TABLE_KEYS.filter((k) => result.data.counts[k] > 0).map((k) => (
              <li key={k}><span>{TABLE_LABELS[k]}</span><span className="num">{result.data.counts[k]}</span></li>
            ))}
          </ul>
        </div>
      )}
      {result && !result.ok && (
        <p className="notice" role="alert" data-testid="backup-error">{result.message}</p>
      )}
    </div>
  );
}
