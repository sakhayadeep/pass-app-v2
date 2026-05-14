import { join } from "node:path";
import { existsSync } from "node:fs";
import type { RecoveryData, RecoveryDataInput } from "@/src/storage/types";
import { recoveryDataSchema } from "@/src/lib/validation/schemas";
import {
  readEncryptedFile,
  writeEncryptedFile,
  getDataDir,
} from "./filesystem";

function getRecoveryFilePath(userId: string): string {
  return join(getDataDir(), "recovery", `${userId}.json`);
}

export async function saveRecoveryData(
  data: RecoveryDataInput
): Promise<void> {
  const parsed = recoveryDataSchema.parse(data);

  const now = new Date().toISOString();
  const recovery: RecoveryData = {
    userId: parsed.userId,
    encryptedRecoveryData: parsed.encryptedRecoveryData,
    createdAt: now,
    updatedAt: now,
  };

  await writeEncryptedFile(
    getRecoveryFilePath(parsed.userId),
    JSON.stringify(recovery)
  );
}

export async function getRecoveryData(
  userId: string
): Promise<RecoveryData | null> {
  const filePath = getRecoveryFilePath(userId);
  if (!existsSync(filePath)) return null;

  const content = await readEncryptedFile(filePath);
  return JSON.parse(content);
}
