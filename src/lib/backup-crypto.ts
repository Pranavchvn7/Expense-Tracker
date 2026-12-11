import { randomBytes, createCipheriv, createDecipheriv, scrypt } from "node:crypto";
import { promisify } from "node:util";

const scryptAsync = promisify(scrypt) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

/** File header: a fixed marker, so a wrong file is rejected before any decryption. */
export const BACKUP_MAGIC = Buffer.from("EXPBK1", "utf8");
const SALT_BYTES = 16;
const IV_BYTES = 12;
const TAG_BYTES = 16;
const KDF = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

export { PASSWORD_MIN, PASSWORD_MAX } from "@/lib/backup-labels";

/** Thrown for any problem with a backup file or password. The message is safe to show. */
export class BackupFileError extends Error {}

async function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return scryptAsync(password, salt, 32, KDF);
}

/** Encrypts the backup with AES-256-GCM. The key comes from the password via scrypt; the password is not stored. */
export async function encryptBackup(plain: Buffer, password: string): Promise<Buffer> {
  const salt = randomBytes(SALT_BYTES);
  const iv = randomBytes(IV_BYTES);
  const key = await deriveKey(password, salt);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([BACKUP_MAGIC, salt, iv, tag, body]);
}

/** Decrypts a backup. A wrong password and a damaged file give the same message, so nothing leaks. */
export async function decryptBackup(file: Buffer, password: string): Promise<Buffer> {
  const headerLength = BACKUP_MAGIC.length + SALT_BYTES + IV_BYTES + TAG_BYTES;
  if (file.length <= headerLength || !file.subarray(0, BACKUP_MAGIC.length).equals(BACKUP_MAGIC)) {
    throw new BackupFileError("This is not an Expense Tracker backup file.");
  }
  let offset = BACKUP_MAGIC.length;
  const salt = file.subarray(offset, (offset += SALT_BYTES));
  const iv = file.subarray(offset, (offset += IV_BYTES));
  const tag = file.subarray(offset, (offset += TAG_BYTES));
  const body = file.subarray(offset);
  try {
    const key = await deriveKey(password, salt);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]);
  } catch {
    throw new BackupFileError("The password is wrong, or the file is damaged.");
  }
}
