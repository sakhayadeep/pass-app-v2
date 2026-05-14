import { existsSync } from "node:fs";
import { readdir } from "node:fs/promises";
import { join } from "node:path";
import type { Session, SessionInput, Device } from "@/src/storage/types";
import { sessionInputSchema } from "@/src/lib/validation/schemas";
import {
  readEncryptedFile,
  writeEncryptedFile,
  deleteFile,
  getDataDir,
} from "./filesystem";

function getSessionFilePath(sessionId: string): string {
  return join(getDataDir(), "sessions", `${sessionId}.json`);
}

export async function createSession(data: SessionInput): Promise<Session> {
  const parsed = sessionInputSchema.parse(data);

  const now = new Date().toISOString();
  const session: Session = {
    id: parsed.token,
    userId: parsed.userId,
    deviceId: parsed.deviceId,
    token: parsed.token,
    expiresAt: parsed.expiresAt,
    createdAt: now,
  };

  await writeEncryptedFile(
    getSessionFilePath(session.id),
    JSON.stringify(session)
  );
  return session;
}

export async function getSession(
  sessionId: string
): Promise<Session | null> {
  const filePath = getSessionFilePath(sessionId);
  if (!existsSync(filePath)) return null;

  const content = await readEncryptedFile(filePath);
  const session: Session = JSON.parse(content);

  if (new Date(session.expiresAt) < new Date()) {
    await deleteFile(filePath);
    return null;
  }

  return session;
}

export async function revokeSession(sessionId: string): Promise<void> {
  await deleteFile(getSessionFilePath(sessionId));
}

export async function listDevices(userId: string): Promise<Device[]> {
  const dir = join(getDataDir(), "sessions");
  if (!existsSync(dir)) return [];

  const files = await readdir(dir);
  const devicesMap = new Map<string, Device>();

  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const content = await readEncryptedFile(join(dir, file));
    const session: Session = JSON.parse(content);
    if (
      session.userId === userId &&
      new Date(session.expiresAt) > new Date()
    ) {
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
  }

  return Array.from(devicesMap.values());
}
