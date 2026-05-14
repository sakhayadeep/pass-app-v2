import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createStorage } from "@/src/storage/factory/create-storage";
import { safeError } from "@/src/lib/security/logger";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session_token")?.value;

    if (!sessionToken) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      );
    }

    const storage = await createStorage();
    const session = await storage.getSession(sessionToken);

    if (!session) {
      return NextResponse.json(
        { error: "Session expired" },
        { status: 401 }
      );
    }

    const user = await storage.getUserById(session.userId);

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 401 }
      );
    }

    return NextResponse.json({ id: user.id, email: user.email });
  } catch (error) {
    safeError("session", error);
    return NextResponse.json(
      { error: "Session check failed" },
      { status: 500 }
    );
  }
}
