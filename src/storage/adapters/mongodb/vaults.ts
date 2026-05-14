import { randomUUID } from "node:crypto";
import type {
  EncryptedVault,
  SaveVaultInput,
  UpdateVaultInput,
} from "@/src/storage/types";
import {
  saveVaultSchema,
  updateVaultSchema,
} from "@/src/lib/validation/schemas";
import { getDb } from "./client";
import type { WithId, Document } from "mongodb";

const COLLECTION = "vaults";

function toVault(doc: WithId<Document>): EncryptedVault {
  return doc as unknown as EncryptedVault;
}

export async function saveVault(
  data: SaveVaultInput
): Promise<EncryptedVault> {
  const parsed = saveVaultSchema.parse(data);

  const db = await getDb();
  const existing = await db
    .collection(COLLECTION)
    .findOne({ userId: parsed.userId });

  if (existing) {
    const now = new Date().toISOString();
    await db.collection(COLLECTION).updateOne(
      { _id: existing._id },
      {
        $set: {
          encryptedVault: parsed.encryptedVault,
          vaultVersion: parsed.vaultVersion,
          updatedAt: now,
        },
      }
    );
    return {
      ...toVault(existing as WithId<Document>),
      encryptedVault: parsed.encryptedVault,
      vaultVersion: parsed.vaultVersion,
      updatedAt: now,
    };
  }

  const now = new Date().toISOString();
  const vault: EncryptedVault = {
    id: randomUUID(),
    userId: parsed.userId,
    encryptedVault: parsed.encryptedVault,
    vaultVersion: parsed.vaultVersion,
    updatedAt: now,
  };

  await db.collection(COLLECTION).insertOne(vault);
  return vault;
}

export async function loadVault(
  userId: string
): Promise<EncryptedVault | null> {
  const db = await getDb();
  const doc = await db
    .collection(COLLECTION)
    .findOne({ userId });
  if (!doc) return null;
  return toVault(doc as WithId<Document>);
}

export async function updateVault(data: UpdateVaultInput): Promise<void> {
  const parsed = updateVaultSchema.parse(data);

  const db = await getDb();
  const result = await db.collection(COLLECTION).updateOne(
    { id: parsed.vaultId },
    {
      $set: {
        encryptedVault: parsed.encryptedVault,
        vaultVersion: parsed.vaultVersion,
        updatedAt: new Date().toISOString(),
      },
    }
  );

  if (result.matchedCount === 0) {
    throw new Error("Vault not found");
  }
}

export async function deleteVault(vaultId: string): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTION).deleteOne({ id: vaultId });
}
