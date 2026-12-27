import { withSharedIdentity } from "@/lib/mock/shared-identity";
import { mockOwnerDeletion } from "@/lib/mock/owner-deletion";
import { setTimeout } from "node:timers/promises";
import { NextResponse, type NextRequest } from "next/server";
import { mockSessionCookie, sessionCookieName } from "@/lib/session";
import { backendOrigin, liveAreas } from "@/lib/api-routing";
import type { StaffUser } from "@/lib/permissions";
import { finishReset, endSession, getSession, sessionSeconds, startSession, updatePassword, updateProfile } from "@/lib/mock/auth";
import { mockDashboard } from "@/lib/mock/dashboard";
import { handleCatalog } from "@/lib/mock/catalog-handlers";
import { handleMarketing } from "@/lib/mock/marketing-handlers";
import { handleSales } from "@/lib/mock/sales-handlers";
import { handleAdmin } from "@/lib/mock/admin-handlers";
import { auditWrite } from "@/lib/mock/audit-store";
import { staffDirectory } from "@/lib/mock/auth";
import { forbidden, notFound, problem } from "@/lib/mock/http";
import { hasPermission } from "@/lib/permissions";

async function handle(request: NextRequest, context: RouteContext<"/api/admin/v1/[...segments]">) {
  const { segments } = await context.params;
  const live = liveAreas();
  if (live.includes(segments[0])) return notFound();
  const key = request.method + " " + segments.join("/");
  if (request.method !== "GET") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    const sameOrigin = origin === request.nextUrl.origin || origin === request.nextUrl.protocol + "//" + host;
    if (origin && !sameOrigin) return forbidden();
  }

  await setTimeout(95);
  if (request.headers.get("x-upping-mock-error") === "1" && process.env.UPPING_TEST_MOCK_ERRORS === "1") {
    return problem(503, "SERVICE_UNAVAILABLE", "Mock service unavailable");
  }

  const token = request.cookies.get(mockSessionCookie)?.value;
  let backendUser: StaffUser | undefined;
  if (live.length) {
    const cookie = sessionCookieName(),
      value = cookie && request.cookies.get(cookie)?.value;
    if (!cookie || !value) return problem(401, "UNAUTHENTICATED", "Sign in to continue");
    try {
      const me = await fetch(new URL("/api/admin/v1/auth/me", backendOrigin()), {
        cache: "no-store",
        redirect: "error",
        headers: { ...(process.env.PROXY_SHARED_SECRET && {"X-Upping-Proxy-Secret":process.env.PROXY_SHARED_SECRET}), cookie: cookie + "=" + encodeURIComponent(value) },
      });
      if (me.status === 401) return problem(401, "UNAUTHENTICATED", "Sign in to continue");
      if (me.status === 403) return forbidden();
      if (!me.ok) throw new Error("Identity service unavailable");
      backendUser = await me.json();
      if (!backendUser?.id || !Array.isArray(backendUser.permissions)) throw new Error("Invalid identity");
    } catch {
      return problem(503, "SERVICE_UNAVAILABLE", "Identity service unavailable");
    }
  }
  const dispatch = () =>
    auditWrite(
      request.method,
      segments,
      () =>
        backendUser?.id ??
        staffDirectory().find((s) => s.email === getSession(token)?.email)?.id ??
        "anonymous",
      async () => {
        if (key === "POST auth/reset-password") {
          const input = await request.json().catch(() => null);
          return input && finishReset(input.email, input.code, input.newPassword)
            ? new Response(null, {status:204}) : problem(422, "VALIDATION_ERROR", "Invalid or expired code");
        }
        if (key === "POST auth/login") {
          const input = await request.json().catch(() => null);
          const session = input && startSession(input);
          if (!session) return problem(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
          endSession(token);
          const response = NextResponse.json(session.user);
          response.cookies.set(mockSessionCookie, session.token, {
            httpOnly: true,
            maxAge: sessionSeconds,
            sameSite: "lax",
            path: "/",
            secure: request.nextUrl.protocol === "https:",
          });
          return response;
        }

        if (key === "POST auth/logout") {
          endSession(token);
          const response = new NextResponse(null, { status: 204 });
          response.cookies.delete(mockSessionCookie);
          return response;
        }

        const user = backendUser ?? getSession(token);
        if (!user) return problem(401, "UNAUTHENTICATED", "Sign in to continue");
        if (key === "GET auth/me") return NextResponse.json(user);
        if (key === "GET auth/profile") {
          const record = staffDirectory().find(s => s.email === user.email);
          return record ? NextResponse.json({ name: record.name, email: record.email, phone: record.phone ?? null }) : notFound();
        }
        if (key === "PATCH auth/profile") {
          const input = await request.json().catch(() => null);
          const profile = input && Object.keys(input).every(k => ["name", "phone"].includes(k)) && updateProfile(user.email, input.name, input.phone);
          return profile ? NextResponse.json(profile) : problem(422, "VALIDATION_ERROR", "Check the profile fields");
        }
        if (key === "POST auth/change-password") {
          const fields = updatePassword(user.email, (await request.json().catch(() => ({}))) ?? {});
          return fields
            ? problem(422, "VALIDATION_ERROR", "Check the password fields", fields)
            : new NextResponse(null, { status: 204 });
        }
        if (key === "GET dashboard/summary") {
          return hasPermission(user, ["dashboard.view"])
            ? NextResponse.json(mockDashboard(user))
            : forbidden();
        }

        const [area, id, action] = segments;
        const deletion = mockOwnerDeletion(request, user, area, id, action);
        if (deletion) return deletion;
        if (["settings", "cache", "staff", "audit"].includes(area))
          return handleAdmin(request, user, area, id, action);
        if (["orders", "customers", "reviews", "newsletter"].includes(area))
          return handleSales(request, user, area, id, action);
        if (area === "banners" || area === "announcements" || area === "offers" || area === "promo-codes") {
          return handleMarketing(request, user, area, id, action);
        }
        return handleCatalog(request, user, segments);
      },
    );
  if (live.length) return dispatch();
  return withSharedIdentity(request.method !== "GET" && ["staff", "auth"].includes(segments[0]), dispatch);
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
