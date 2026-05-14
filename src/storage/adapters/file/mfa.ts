import { existsSync } from "node:fs";
import { join } from "node:path";
import type { MfaData } from "@/src/storage/types";
import { readEncryptedFile, writeEncryptedFile, deleteFile, getDataDir } from "./filesystem";

function getMfaFilePath(userId: string): string {
  return join(getDataDir(), "mfa", `${userId}.json`);
}

export async function getMfaData(userId: string): Promise<MfaData | null> {
  const filePath = getMfaFilePath(userId);
  if (!existsSync(filePath)) return null;
  const content = await readEncryptedFile(filePath);
  return JSON.parse(content);
}

export async function setMfaData(userId: string, data: MfaData): Promise<void> {
  await writeEncryptedFile(getMfaFilePath(userId), JSON.stringify(data));
}

export async function clearMfaData(userId: string): Promise<void> {
  await deleteFile(getMfaFilePath(userId));
}
