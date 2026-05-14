import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import type { User, CreateUserInput } from "@/src/storage/types";
import { createUserSchema } from "@/src/lib/validation/schemas";
import {
  readEncryptedFile,
  writeEncryptedFile,
  getDataDir,
} from "./filesystem";

function getUserFilePath(userId: string): string {
  return join(getDataDir(), "users", `${userId}.json`);
}

export async function createUser(data: CreateUserInput): Promise<User> {
  const parsed = createUserSchema.parse(data);

  const existing = await getUserByEmail(parsed.email);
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

  await writeEncryptedFile(getUserFilePath(user.id), JSON.stringify(user));
  return user;
}

export async function getUserByEmail(email: string): Promise<User | null> {
  const dir = join(getDataDir(), "users");
  if (!existsSync(dir)) return null;

  const files = await readdir(dir);

  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const content = await readEncryptedFile(join(dir, file));
    const user: User = JSON.parse(content);
    if (user.email === email) return user;
  }

  return null;
}

export async function getUserById(userId: string): Promise<User | null> {
  const filePath = getUserFilePath(userId);
  if (!existsSync(filePath)) return null;

  const content = await readEncryptedFile(filePath);
  return JSON.parse(content);
}

export async function updateUser(
  userId: string,
  data: Partial<Pick<User, "authVerifier" | "salt" | "publicKey" | "encryptedMasterKey">>
): Promise<void> {
  const filePath = getUserFilePath(userId);
  if (!existsSync(filePath)) {
    throw new Error("User not found");
  }

  const content = await readEncryptedFile(filePath);
  const user: User = JSON.parse(content);

  if (data.authVerifier !== undefined) user.authVerifier = data.authVerifier;
  if (data.salt !== undefined) user.salt = data.salt;
  if (data.publicKey !== undefined) user.publicKey = data.publicKey;
  if (data.encryptedMasterKey !== undefined)
    user.encryptedMasterKey = data.encryptedMasterKey;
  user.updatedAt = new Date().toISOString();

  await writeEncryptedFile(filePath, JSON.stringify(user));
}
