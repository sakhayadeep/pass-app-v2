import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import type {
  EncryptedVault,
  SaveVaultInput,
  UpdateVaultInput,
} from "@/src/storage/types";
import {
  saveVaultSchema,
  updateVaultSchema,
} from "@/src/lib/validation/schemas";
import {
  readEncryptedFile,
  writeEncryptedFile,
  deleteFile,
  getDataDir,
} from "./filesystem";

function getVaultFilePath(vaultId: string): string {
  return join(getDataDir(), "vaults", `${vaultId}.json`);
}

export async function saveVault(
  data: SaveVaultInput
): Promise<EncryptedVault> {
  const parsed = saveVaultSchema.parse(data);

  const existing = await loadVaultByUserId(parsed.userId);
  if (existing) {
    const now = new Date().toISOString();
    existing.encryptedVault = parsed.encryptedVault;
    existing.vaultVersion = parsed.vaultVersion;
    existing.updatedAt = now;
    await writeEncryptedFile(
      getVaultFilePath(existing.id),
      JSON.stringify(existing)
    );
    return existing;
  }

  const now = new Date().toISOString();
  const vault: EncryptedVault = {
    id: randomUUID(),
    userId: parsed.userId,
    encryptedVault: parsed.encryptedVault,
    vaultVersion: parsed.vaultVersion,
    updatedAt: now,
  };

  await writeEncryptedFile(getVaultFilePath(vault.id), JSON.stringify(vault));
  return vault;
}

export async function loadVault(
  userId: string
): Promise<EncryptedVault | null> {
  return loadVaultByUserId(userId);
}

async function loadVaultByUserId(
  userId: string
): Promise<EncryptedVault | null> {
  const dir = join(getDataDir(), "vaults");
  if (!existsSync(dir)) return null;

  const files = await readdir(dir);

  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const content = await readEncryptedFile(join(dir, file));
    const vault: EncryptedVault = JSON.parse(content);
    if (vault.userId === userId) return vault;
  }

  return null;
}

export async function updateVault(data: UpdateVaultInput): Promise<void> {
  const parsed = updateVaultSchema.parse(data);

  const filePath = getVaultFilePath(parsed.vaultId);
  if (!existsSync(filePath)) {
    throw new Error("Vault not found");
  }

  const content = await readEncryptedFile(filePath);
  const vault: EncryptedVault = JSON.parse(content);

  vault.encryptedVault = parsed.encryptedVault;
  vault.vaultVersion = parsed.vaultVersion;
  vault.updatedAt = new Date().toISOString();

  await writeEncryptedFile(filePath, JSON.stringify(vault));
}

export async function deleteVault(vaultId: string): Promise<void> {
  await deleteFile(getVaultFilePath(vaultId));
}
