import type { MfaData } from "@/src/storage/types";
import { getDb } from "./client";

const COLLECTION = "mfa";

export async function getMfaData(userId: string): Promise<MfaData | null> {
  const db = await getDb();
  const doc = await db.collection(COLLECTION).findOne({ userId });
  if (!doc) return null;
  return doc as unknown as MfaData;
}

export async function setMfaData(userId: string, data: MfaData): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTION).replaceOne(
    { userId },
    data,
    { upsert: true },
  );
}

export async function clearMfaData(userId: string): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTION).deleteOne({ userId });
}
