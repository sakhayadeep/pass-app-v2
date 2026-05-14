import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createStorage } from "@/src/storage/factory/create-storage";
import { safeError } from "@/src/lib/security/logger";
import { getMfaToken, consumeMfaToken } from "@/src/lib/auth/mfa-token-store";
import { hashBackupCode } from "@/src/lib/crypto/mfa";
import { generateToken, COOKIE_NAME } from "@/src/lib/security/csrf";

export async function POST(request: Request) {
  try {
    const { mfaToken, code } = await request.json();
    if (!mfaToken || !code) {
      return NextResponse.json(
        { error: "mfaToken and code are required" },
        { status: 400 },
      );
    }

    const tokenData = getMfaToken(mfaToken);
    if (!tokenData) {
      return NextResponse.json(
        { error: "MFA session expired or invalid. Please log in again." },
        { status: 401 },
      );
    }

    const storage = await createStorage();
    const mfaData = await storage.getMfaData(tokenData.userId);
    if (!mfaData || !mfaData.enabled) {
      return NextResponse.json({ error: "MFA is not enabled" }, { status: 400 });
    }

    const hashedInput = hashBackupCode(code.trim());
    const idx = mfaData.backupCodes.indexOf(hashedInput);
    if (idx === -1) {
      return NextResponse.json({ error: "Invalid backup code" }, { status: 401 });
    }

    consumeMfaToken(mfaToken);
    mfaData.backupCodes.splice(idx, 1);
    await storage.setMfaData(tokenData.userId, mfaData);

    const user = await storage.getUserById(tokenData.userId);
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const sessionToken = randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();

    await storage.createSession({
      userId: tokenData.userId,
      deviceId: "default",
      token: sessionToken,
      expiresAt,
    });

    const csrfToken = generateToken();
    const cookieStore = await cookies();
    cookieStore.set("session_token", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: new Date(expiresAt),
      path: "/",
    });
    cookieStore.set(COOKIE_NAME, csrfToken, {
      httpOnly: false,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: new Date(expiresAt),
      path: "/",
    });

    return NextResponse.json({ id: user.id, email: user.email, csrfToken });
  } catch (error) {
    safeError("mfa-backup", error);
    return NextResponse.json({ error: "Backup code verification failed" }, { status: 500 });
  }
}
