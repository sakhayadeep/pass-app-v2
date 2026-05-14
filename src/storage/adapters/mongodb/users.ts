import { randomUUID } from "node:crypto";
import type { User, CreateUserInput } from "@/src/storage/types";
import { createUserSchema } from "@/src/lib/validation/schemas";
import { getDb } from "./client";
import type { WithId, Document } from "mongodb";

const COLLECTION = "users";

function toUser(doc: WithId<Document>): User {
  return doc as unknown as User;
}

export async function createUser(data: CreateUserInput): Promise<User> {
  const parsed = createUserSchema.parse(data);

  const db = await getDb();
  const existing = await db
    .collection(COLLECTION)
    .findOne({ email: parsed.email });

  if (existing) {
    throw new Error("User with this email already exists");
  }

  const now = new Date().toISOString();
  const user: User = {
    id: randomUUID(),
    email: parsed.email,
    authVerifier: parsed.authVerifier,
    salt: parsed.salt,
    publicKey: parsed.publicKey,
    encryptedMasterKey: parsed.encryptedMasterKey,
    createdAt: now,
    updatedAt: now,
  };

  await db.collection(COLLECTION).insertOne(user);
  return user;
}

export async function getUserByEmail(
  email: string
): Promise<User | null> {
  const db = await getDb();
  const doc = await db
    .collection(COLLECTION)
    .findOne({ email });
  if (!doc) return null;
  return toUser(doc as WithId<Document>);
}

export async function getUserById(userId: string): Promise<User | null> {
  const db = await getDb();
  const doc = await db
    .collection(COLLECTION)
    .findOne({ id: userId });
  if (!doc) return null;
  return toUser(doc as WithId<Document>);
}

export async function updateUser(
  userId: string,
  data: Partial<Pick<User, "authVerifier" | "salt" | "publicKey" | "encryptedMasterKey">>
): Promise<void> {
  const db = await getDb();
  const update: Record<string, unknown> = { updatedAt: new Date().toISOString() };

  if (data.authVerifier !== undefined) update.authVerifier = data.authVerifier;
  if (data.salt !== undefined) update.salt = data.salt;
  if (data.publicKey !== undefined) update.publicKey = data.publicKey;
  if (data.encryptedMasterKey !== undefined)
    update.encryptedMasterKey = data.encryptedMasterKey;

  const result = await db
    .collection(COLLECTION)
    .updateOne({ id: userId }, { $set: update });

  if (result.matchedCount === 0) {
    throw new Error("User not found");
  }
}
