import { NextResponse, type NextRequest } from "next/server";
import { safeReturnPath, sessionCookieName } from "@/lib/session";

export function proxy(request: NextRequest) {
  const cookieName = sessionCookieName();
  if (request.nextUrl.pathname !== "/login" && (!cookieName || !request.cookies.has(cookieName))) {
    const target = new URL("/login", request.url);
    target.searchParams.set("returnTo", safeReturnPath(request.nextUrl.pathname + request.nextUrl.search));
    return NextResponse.redirect(target);
  }

  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    "script-src 'self' 'nonce-" + nonce + "' 'strict-dynamic'" + (dev ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "connect-src 'self'" + (dev ? " ws:" : ""),
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

export const config = {
  matcher: ["/((?!api/|_next/|images/|favicon.ico).*)"],
};
