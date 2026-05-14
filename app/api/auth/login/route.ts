import { randomUUID, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createStorage } from "@/src/storage/factory/create-storage";
import { checkRateLimit, rateLimitKey } from "@/src/lib/security/rate-limiter";
import { generateToken, COOKIE_NAME } from "@/src/lib/security/csrf";
import { safeError } from "@/src/lib/security/logger";
import { createMfaToken } from "@/src/lib/auth/mfa-token-store";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const { allowed, retryAfter } = checkRateLimit(rateLimitKey(ip, "login"));
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const { email, authVerifier } = await request.json();

    if (!email || !authVerifier) {
      return NextResponse.json(
        { error: "Email and authVerifier are required" },
        { status: 400 }
      );
    }

    const storage = await createStorage();
    const user = await storage.getUserByEmail(email);

    if (!user) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    if (
      user.authVerifier.length !== authVerifier.length ||
      !timingSafeEqual(Buffer.from(user.authVerifier), Buffer.from(authVerifier))
    ) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    const mfaData = await storage.getMfaData(user.id);
    if (mfaData?.enabled) {
      const mfaToken = createMfaToken(user.id);
      return NextResponse.json({ mfaRequired: true, mfaToken });
    }

    const sessionToken = randomUUID();
    const expiresAt = new Date(
      Date.now() + 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    await storage.createSession({
      userId: user.id,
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
    safeError("login", error);
    return NextResponse.json(
      { error: "Login failed" },
      { status: 500 }
    );
  }
}
