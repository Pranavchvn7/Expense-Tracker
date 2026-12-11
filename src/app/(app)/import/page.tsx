import { redirect } from "next/navigation";

/** CSV import was removed. Old links go to Backup & restore. */
export default function ImportPage() {
  redirect("/backup");
}
