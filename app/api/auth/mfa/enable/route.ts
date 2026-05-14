import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySync } from "otplib";
import { createStorage } from "@/src/storage/factory/create-storage";
import { getUserIdFromSession } from "@/src/lib/auth/session";
import { safeError } from "@/src/lib/security/logger";
import { generateBackupCodes, hashBackupCode } from "@/src/lib/crypto/mfa";
import type { MfaData } from "@/src/storage/types";

export async function POST(request: Request) {
  try {
    const userId = await getUserIdFromSession();

    if (!userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { code } = await request.json();
    if (!code || typeof code !== "string") {
      return NextResponse.json({ error: "Verification code is required" }, { status: 400 });
    }

    const cookieStore = await cookies();
    const secret = cookieStore.get("mfa_setup_secret")?.value;
    if (!secret) {
      return NextResponse.json(
        { error: "MFA setup session expired. Please start again." },
        { status: 400 },
      );
    }

    const isValid = verifySync({ token: code, secret, epochTolerance: 60 });
    if (!isValid?.valid) {
      return NextResponse.json({ error: "Invalid verification code" }, { status: 400 });
    }

    const backupCodes = generateBackupCodes();
    const hashedBackupCodes = backupCodes.map(hashBackupCode);

    const now = new Date().toISOString();
    const mfaData: MfaData = {
      userId,
      secret,
      enabled: true,
      backupCodes: hashedBackupCodes,
      createdAt: now,
      updatedAt: now,
    };

    const storage = await createStorage();
    await storage.setMfaData(userId, mfaData);

    cookieStore.delete("mfa_setup_secret");

    return NextResponse.json({ backupCodes });
  } catch (error) {
    safeError("mfa-enable", error);
    return NextResponse.json({ error: "Failed to enable MFA" }, { status: 500 });
  }
}
