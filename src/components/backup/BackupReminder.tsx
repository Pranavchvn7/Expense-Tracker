import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/session";
import { BACKUP_REMINDER_DAYS } from "@/lib/backup-labels";

/** Suggests a backup when none has been made, or the last one is older than the reminder period. Shows nothing otherwise. */
export async function BackupReminder() {
  const { userId } = await requireSession();
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { lastBackupAt: true } });
  const last = user?.lastBackupAt ?? null;
  const days = last ? Math.floor((Date.now() - last.getTime()) / 86_400_000) : null;
  if (days !== null && days < BACKUP_REMINDER_DAYS) return null;

  return (
    <p className="notice backup-reminder" role="note" data-testid="backup-reminder">
      <strong>{last ? `Your last backup was ${days} days ago.` : "You have not made a backup yet."}</strong>{" "}
      Make one every month, so you can restore everything after an emergency. <Link href="/backup">Backup &amp; restore</Link>
    </p>
  );
}
