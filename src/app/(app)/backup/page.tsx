import { CollapsibleCard } from "@/components/cards/CollapsibleCard";
import { BackupPanel } from "@/components/backup/BackupPanel";
import { BackupReminder } from "@/components/backup/BackupReminder";
import { RestorePanel } from "@/components/backup/RestorePanel";

export default function BackupPage() {
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Backup &amp; restore</h1>
          <p>Keep an encrypted copy of all your data, and restore it after an emergency.</p>
        </div>
      </div>

      <BackupReminder />

      <CollapsibleCard title="Make a backup" testId="backup-card">
        <BackupPanel />
      </CollapsibleCard>

      <CollapsibleCard title="Restore from a backup" testId="restore-card" defaultOpen={false}>
        <RestorePanel />
      </CollapsibleCard>
    </>
  );
}
