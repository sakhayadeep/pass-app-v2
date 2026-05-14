import { randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const TOKEN_BYTES = 32;
const COOKIE_NAME = "csrf_token";
const HEADER_NAME = "x-csrf-token";

export function generateToken(): string {
  return randomBytes(TOKEN_BYTES).toString("hex");
}

export function validateToken(cookieToken: string | undefined, headerToken: string | undefined): boolean {
  if (!cookieToken || !headerToken) return false;
  if (cookieToken.length !== headerToken.length) return false;

  try {
    return timingSafeEqual(Buffer.from(cookieToken), Buffer.from(headerToken));
  } catch {
    return false;
  }
}

export async function requireCsrf(request: Request): Promise<NextResponse | null> {
  const cookieStore = await cookies();
  const cookieToken = cookieStore.get(COOKIE_NAME)?.value;
  const headerToken = request.headers.get(HEADER_NAME) ?? undefined;

  if (!validateToken(cookieToken, headerToken)) {
    return NextResponse.json(
      { error: "Invalid CSRF token" },
      { status: 403 }
    );
  }

  return null;
}

export { COOKIE_NAME, HEADER_NAME };
