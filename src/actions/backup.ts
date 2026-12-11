"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { rateLimit } from "@/lib/rate-limit";
import { HttpError, safely, type ActionResult } from "@/lib/errors";
import { BackupFileError, PASSWORD_MAX, PASSWORD_MIN, decryptBackup, encryptBackup } from "@/lib/backup-crypto";
import { buildBackup, countsOf, parseBackup, restoreBackup, type Counts } from "@/lib/backup-data";

/** Largest backup file accepted for restore. */
const MAX_FILE_BYTES = 15 * 1024 * 1024;

const passwordSchema = z.string().min(PASSWORD_MIN, `Use at least ${PASSWORD_MIN} characters`).max(PASSWORD_MAX);

/** Turns a backup problem into a message the user can read. Anything else stays generic. */
async function guarded<T>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  return safely(async () => {
    try {
      return await fn();
    } catch (err) {
      if (err instanceof BackupFileError) throw new HttpError(400, err.message);
      throw err;
    }
  });
}

export type BackupFile = { base64: string; filename: string; bytes: number; createdAt: string; counts: Counts };

/** Builds the encrypted backup for the signed-in user and records when it was made. */
export async function createBackupFile(fd: FormData): Promise<ActionResult<BackupFile>> {
  return guarded(async () => {
    const { userId } = await requireSession();
    await rateLimit(`backup:create:${userId}`, 5, 3600);
    const password = passwordSchema.parse(String(fd.get("password") ?? ""));
    if (password !== String(fd.get("confirm") ?? "")) throw new HttpError(400, "The two passwords do not match.");

    const now = new Date();
    const payload = await buildBackup(userId, now);
    const sealed = await encryptBackup(Buffer.from(JSON.stringify(payload), "utf8"), password);
    await prisma.user.update({ where: { id: userId }, data: { lastBackupAt: now }, select: { id: true } });

    const day = now.toISOString().slice(0, 10);
    return {
      base64: sealed.toString("base64"),
      filename: `expense-tracker-backup-${day}.etbackup`,
      bytes: sealed.length,
      createdAt: now.toISOString(),
      counts: countsOf(payload.tables),
    };
  });
}

export type RestoreSummary = { counts: Counts; createdAt: string };

/** Replaces the signed-in user's data with the contents of a backup file. */
export async function restoreFromBackup(fd: FormData): Promise<ActionResult<RestoreSummary>> {
  return guarded(async () => {
    const { userId } = await requireSession();
    await rateLimit(`backup:restore:${userId}`, 5, 3600);
    if (String(fd.get("confirm") ?? "") !== "yes") throw new HttpError(400, "Tick the box to confirm the restore.");
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) throw new HttpError(400, "Choose a backup file.");
    if (file.size > MAX_FILE_BYTES) throw new HttpError(400, "This file is too large to be a backup.");
    const password = passwordSchema.parse(String(fd.get("password") ?? ""));

    const sealed = Buffer.from(await file.arrayBuffer());
    const plain = await decryptBackup(sealed, password);
    const payload = parseBackup(plain.toString("utf8"));
    const counts = await restoreBackup(userId, payload);

    revalidatePath("/", "layout");
    return { counts, createdAt: payload.createdAt };
  });
}
