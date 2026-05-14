import { NextResponse } from "next/server";
import { createStorage } from "@/src/storage/factory/create-storage";
import { checkRateLimit, rateLimitKey } from "@/src/lib/security/rate-limiter";
import { safeError } from "@/src/lib/security/logger";

export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for") ?? "unknown";
    const { allowed, retryAfter } = checkRateLimit(rateLimitKey(ip, "salt"));
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many requests. Please try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfter) } }
      );
    }

    const { email } = await request.json();

    if (!email) {
      return NextResponse.json(
        { error: "Email is required" },
        { status: 400 }
      );
    }

    const storage = await createStorage();
    const user = await storage.getUserByEmail(email);

    const salt = user?.salt ?? null;

    return NextResponse.json({ salt });
  } catch (error) {
    safeError("salt", error);
    return NextResponse.json(
      { error: "Failed to fetch salt" },
      { status: 500 }
    );
  }
}
