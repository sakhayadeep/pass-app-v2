import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createStorage } from "@/src/storage/factory/create-storage";
import { checkRateLimit, rateLimitKey } from "@/src/lib/security/rate-limiter";
import { generateToken, COOKIE_NAME } from "@/src/lib/security/csrf";
import { safeError } from "@/src/lib/security/logger";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const { allowed, retryAfter } = checkRateLimit(rateLimitKey(ip, "register"));
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const { email, authVerifier, salt } = await request.json();

    if (!email || !authVerifier || !salt) {
      return NextResponse.json(
        { error: "Email, authVerifier, and salt are required" },
        { status: 400 }
      );
    }

    const storage = await createStorage();
    const existing = await storage.getUserByEmail(email);

    if (existing) {
      return NextResponse.json(
        { error: "User with this email already exists" },
        { status: 409 }
      );
    }

    const user = await storage.createUser({
      email,
      authVerifier,
      salt,
      publicKey: "",
      encryptedMasterKey: "",
    });

    await storage.saveVault({
      userId: user.id,
      encryptedVault: "",
      vaultVersion: 1,
    });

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
    safeError("register", error);
    return NextResponse.json(
      { error: "Registration failed" },
      { status: 500 }
    );
  }
}
