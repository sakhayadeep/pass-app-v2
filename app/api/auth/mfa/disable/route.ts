import { NextResponse } from "next/server";
import { verifySync } from "otplib";
import { createStorage } from "@/src/storage/factory/create-storage";
import { getUserIdFromSession } from "@/src/lib/auth/session";
import { safeError } from "@/src/lib/security/logger";

export async function POST(request: Request) {
  try {
    const userId = await getUserIdFromSession();

    if (!userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { code } = await request.json();
    if (!code || typeof code !== "string") {
      return NextResponse.json(
        { error: "Current TOTP code is required to disable MFA" },
        { status: 400 },
      );
    }

    const storage = await createStorage();
    const mfaData = await storage.getMfaData(userId);

    if (!mfaData || !mfaData.enabled) {
      return NextResponse.json({ error: "MFA is not enabled" }, { status: 400 });
    }

    const isValid = verifySync({ token: code, secret: mfaData.secret, epochTolerance: 60 });
    if (!isValid.valid) {
      return NextResponse.json({ error: "Invalid TOTP code" }, { status: 400 });
    }

    await storage.clearMfaData(userId);

    return NextResponse.json({ success: true });
  } catch (error) {
    safeError("mfa-disable", error);
    return NextResponse.json({ error: "Failed to disable MFA" }, { status: 500 });
  }
}
