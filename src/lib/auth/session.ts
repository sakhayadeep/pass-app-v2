import { cookies } from "next/headers";
import { createStorage } from "@/src/storage/factory/create-storage";

export async function getUserIdFromSession(): Promise<string | null> {
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("session_token")?.value;
  if (!sessionToken) return null;

  const storage = await createStorage();
  const session = await storage.getSession(sessionToken);
  if (!session) return null;

  return session.userId;
}
