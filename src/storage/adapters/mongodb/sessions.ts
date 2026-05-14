import type { Session, SessionInput, Device } from "@/src/storage/types";
import { sessionInputSchema } from "@/src/lib/validation/schemas";
import { getDb } from "./client";
import type { WithId, Document } from "mongodb";

const COLLECTION = "sessions";

function toSession(doc: WithId<Document>): Session {
  return doc as unknown as Session;
}

export async function createSession(data: SessionInput): Promise<Session> {
  const parsed = sessionInputSchema.parse(data);

  const db = await getDb();
  const now = new Date().toISOString();
  const session: Session = {
    id: parsed.token,
    userId: parsed.userId,
    deviceId: parsed.deviceId,
    token: parsed.token,
    expiresAt: parsed.expiresAt,
    createdAt: now,
  };

  await db.collection(COLLECTION).insertOne(session);
  return session;
}

export async function getSession(
  sessionId: string
): Promise<Session | null> {
  const db = await getDb();
  const doc = await db
    .collection(COLLECTION)
    .findOne({ id: sessionId });

  if (!doc) return null;

  const session = toSession(doc as WithId<Document>);

  if (new Date(session.expiresAt) < new Date()) {
    await db.collection(COLLECTION).deleteOne({ _id: doc._id });
    return null;
  }

  return session;
}

export async function revokeSession(sessionId: string): Promise<void> {
  const db = await getDb();
  await db.collection(COLLECTION).deleteOne({ id: sessionId });
}

export async function listDevices(userId: string): Promise<Device[]> {
  const db = await getDb();
  const docs = await db
    .collection(COLLECTION)
    .find({
      userId,
      expiresAt: { $gt: new Date().toISOString() },
    })
    .toArray();

  const sessions = docs.map(
    (doc) => toSession(doc as WithId<Document>)
  );

  const devicesMap = new Map<string, Device>();

  for (const session of sessions) {
    if (!devicesMap.has(session.deviceId)) {
      devicesMap.set(session.deviceId, {
        id: session.deviceId,
        userId: session.userId,
        name: `Device ${session.deviceId.slice(0, 8)}`,
        lastUsed: session.createdAt,
        createdAt: session.createdAt,
      });
    }
  }

  return Array.from(devicesMap.values());
}
