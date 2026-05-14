import type { RecoveryData, RecoveryDataInput } from "@/src/storage/types";
import { recoveryDataSchema } from "@/src/lib/validation/schemas";
import { getDb } from "./client";
import type { WithId, Document } from "mongodb";

const COLLECTION = "recovery";

function toRecoveryData(doc: WithId<Document>): RecoveryData {
  return doc as unknown as RecoveryData;
}

export async function saveRecoveryData(
  data: RecoveryDataInput
): Promise<void> {
  const parsed = recoveryDataSchema.parse(data);

  const db = await getDb();
  const now = new Date().toISOString();

  await db.collection(COLLECTION).updateOne(
    { userId: parsed.userId },
    {
      $set: {
        encryptedRecoveryData: parsed.encryptedRecoveryData,
        updatedAt: now,
      },
      $setOnInsert: {
        userId: parsed.userId,
        createdAt: now,
      },
    },
    { upsert: true }
  );
}

export async function getRecoveryData(
  userId: string
): Promise<RecoveryData | null> {
  const db = await getDb();
  const doc = await db
    .collection(COLLECTION)
    .findOne({ userId });
  if (!doc) return null;
  return toRecoveryData(doc as WithId<Document>);
}
