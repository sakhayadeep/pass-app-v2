import {
  randomBytes,
  createCipheriv,
  createDecipheriv,
} from "node:crypto";
import {
  readFile,
  writeFile,
  mkdir,
  unlink,
} from "node:fs/promises";
import {
  existsSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
} from "node:fs";
import { join, dirname } from "node:path";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32;
const IV_LENGTH = 16;
const TAG_LENGTH = 16;

let encryptionKey: Buffer | null = null;

function getEncryptionKey(): Buffer {
  if (encryptionKey) return encryptionKey;

  const envKey = process.env.FILE_STORAGE_ENCRYPTION_KEY;
  if (envKey && envKey.length === KEY_LENGTH * 2) {
    encryptionKey = Buffer.from(envKey, "hex");
    return encryptionKey;
  }

  if (process.env.NODE_ENV !== "production") {
    const devKeyPath = join(process.cwd(), "local-data", ".encryption-key");
    if (existsSync(devKeyPath)) {
      const keyHex = readFileSync(devKeyPath, "utf-8").trim();
      encryptionKey = Buffer.from(keyHex, "hex");
      return encryptionKey;
    }

    const newKey = randomBytes(KEY_LENGTH);
    const dir = dirname(devKeyPath);
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
    writeFileSync(devKeyPath, newKey.toString("hex"), "utf-8");
    encryptionKey = newKey;
    return encryptionKey;
  }

  throw new Error(
    "FILE_STORAGE_ENCRYPTION_KEY environment variable must be set in production mode"
  );
}

export async function readEncryptedFile(filePath: string): Promise<string> {
  const data = await readFile(filePath);
  const iv = data.subarray(0, IV_LENGTH);
  const tag = data.subarray(data.length - TAG_LENGTH);
  const ciphertext = data.subarray(IV_LENGTH, data.length - TAG_LENGTH);

  const key = getEncryptionKey();
  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(tag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf-8");
}

export async function writeEncryptedFile(
  filePath: string,
  content: string
): Promise<void> {
  const dir = dirname(filePath);
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }

  const iv = randomBytes(IV_LENGTH);
  const key = getEncryptionKey();
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(content, "utf-8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();

  const tempPath = filePath + ".tmp";
  await writeFile(tempPath, Buffer.concat([iv, encrypted, tag]));
  await writeFile(filePath, Buffer.concat([iv, encrypted, tag]));
  await unlink(tempPath).catch(() => {});
}

export async function deleteFile(filePath: string): Promise<void> {
  await unlink(filePath).catch(() => {});
}

export function getDataDir(): string {
  return join(process.cwd(), "local-data");
}
