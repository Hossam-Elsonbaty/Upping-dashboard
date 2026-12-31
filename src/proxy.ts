import { NextResponse, type NextRequest } from "next/server";
import { mediaOrigin } from "@/lib/api-routing";
import { safeReturnPath, sessionCookieName } from "@/lib/session";

export function proxy(request: NextRequest) {
  if (request.nextUrl.pathname.startsWith("/api/")) {
    const headers = new Headers(request.headers);
    headers.delete("X-Upping-Proxy-Secret");
    const secret = process.env.PROXY_SHARED_SECRET;
    if (secret) headers.set("X-Upping-Proxy-Secret", secret);
    headers.delete("x-forwarded-for");
    const ip = request.headers.get("x-vercel-forwarded-for");
    if (process.env.VERCEL && ip && !ip.includes(",")) headers.set("x-forwarded-for", ip);
    return NextResponse.next({ request: { headers } });
  }
  const cookieName = sessionCookieName();
  if (!["/login", "/reset-password"].includes(request.nextUrl.pathname) && (!cookieName || !request.cookies.has(cookieName))) {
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
    "img-src 'self' blob: data: https: " + mediaOrigin(),
    "frame-src https://challenges.cloudflare.com",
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
  matcher: ["/api/:path*", "/((?!api/|_next/|images/|favicon.ico).*)"],
};
