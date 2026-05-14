import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedRoutes = ["/vault", "/settings"];

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isProtected = protectedRoutes.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );

  let response: NextResponse;

  if (isProtected) {
    const sessionToken = request.cookies.get("session_token")?.value;

    if (!sessionToken) {
      const url = new URL("/", request.url);
      return NextResponse.redirect(url);
    }

    response = NextResponse.next();
  } else {
    response = NextResponse.next();
  }

  response.headers.set("Content-Security-Policy", CSP);
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");

  return response;
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
