import { NextResponse } from "next/server";
import { createStorage } from "@/src/storage/factory/create-storage";
import { getUserIdFromSession } from "@/src/lib/auth/session";
import { safeError } from "@/src/lib/security/logger";

export async function GET() {
  try {
    const userId = await getUserIdFromSession();

    if (!userId) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const storage = await createStorage();
    const mfaData = await storage.getMfaData(userId);

    return NextResponse.json({ enabled: mfaData?.enabled ?? false });
  } catch (error) {
    safeError("mfa-status", error);
    return NextResponse.json({ error: "Failed to check MFA status" }, { status: 500 });
  }
}
