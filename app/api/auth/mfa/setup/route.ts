import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createStorage } from "@/src/storage/factory/create-storage";
import { getUserIdFromSession } from "@/src/lib/auth/session";
import { safeError } from "@/src/lib/security/logger";
import { generateTotpSecret, totpUri } from "@/src/lib/crypto/mfa";

export async function POST() {
  try {
    const userId = await getUserIdFromSession();

    if (!userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const storage = await createStorage();
    const user = await storage.getUserById(userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const secret = generateTotpSecret();

    const cookieStore = await cookies();
    cookieStore.set("mfa_setup_secret", secret, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });

    return NextResponse.json({ secret, uri: totpUri(secret, user.email) });
  } catch (error) {
    safeError("mfa-setup", error);
    return NextResponse.json({ error: "Failed to generate MFA setup" }, { status: 500 });
  }
}
