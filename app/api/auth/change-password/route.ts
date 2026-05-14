import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { verifySync } from "otplib";
import { createStorage } from "@/src/storage/factory/create-storage";
import { checkRateLimit, rateLimitKey } from "@/src/lib/security/rate-limiter";
import { requireCsrf } from "@/src/lib/security/csrf";
import { safeError } from "@/src/lib/security/logger";

export async function POST(request: Request) {
  try {
    const csrfError = await requireCsrf(request);
    if (csrfError) return csrfError;

    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const { allowed, retryAfter } = checkRateLimit(rateLimitKey(ip, "change-password"));
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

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

    const { currentAuthVerifier, newAuthVerifier, newSalt, encryptedVault, vaultVersion: clientVersion, totpCode } =
      await request.json();

    if (!currentAuthVerifier || !newAuthVerifier || !newSalt) {
      return NextResponse.json(
        { error: "currentAuthVerifier, newAuthVerifier, and newSalt are required" },
        { status: 400 }
      );
    }

    if (typeof encryptedVault !== "string") {
      return NextResponse.json(
        { error: "encryptedVault is required" },
        { status: 400 }
      );
    }

    const user = await storage.getUserById(session.userId);

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 404 }
      );
    }

    if (
      user.authVerifier.length !== currentAuthVerifier.length ||
      !timingSafeEqual(Buffer.from(user.authVerifier), Buffer.from(currentAuthVerifier))
    ) {
      return NextResponse.json(
        { error: "Current master password is incorrect" },
        { status: 403 }
      );
    }

    const mfaData = await storage.getMfaData(session.userId);
    if (mfaData?.enabled) {
      if (!totpCode) {
        return NextResponse.json(
          { error: "Authentication code is required" },
          { status: 403 }
        );
      }

      const isValid = verifySync({ token: totpCode, secret: mfaData.secret, epochTolerance: 120 });
      if (!isValid.valid) {
        return NextResponse.json(
          { error: "Invalid authentication code" },
          { status: 403 }
        );
      }
    }

    await storage.updateUser(session.userId, {
      authVerifier: newAuthVerifier,
      salt: newSalt,
    });

    const existing = await storage.loadVault(session.userId);

    if (existing) {
      if (typeof clientVersion === "number" && existing.vaultVersion !== clientVersion) {
        return NextResponse.json(
          { error: "Vault was modified by another session. Please reload." },
          { status: 409 }
        );
      }

      await storage.updateVault({
        vaultId: existing.id,
        encryptedVault,
        vaultVersion: existing.vaultVersion + 1,
      });
    } else {
      await storage.saveVault({
        userId: session.userId,
        encryptedVault,
        vaultVersion: 1,
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    safeError("change-password", error);
    return NextResponse.json(
      { error: "Failed to change master password" },
      { status: 500 }
    );
  }
}
