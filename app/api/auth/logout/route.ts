import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createStorage } from "@/src/storage/factory/create-storage";
import { safeError } from "@/src/lib/security/logger";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const sessionToken = cookieStore.get("session_token")?.value;

    if (sessionToken) {
      const storage = await createStorage();
      await storage.revokeSession(sessionToken);
    }

    cookieStore.set("session_token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    safeError("logout", error);
    return NextResponse.json(
      { error: "Logout failed" },
      { status: 500 }
    );
  }
}
