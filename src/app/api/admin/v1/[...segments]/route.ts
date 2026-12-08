import { setTimeout } from "node:timers/promises";
import { NextResponse, type NextRequest } from "next/server";
import { mockSessionCookie } from "@/lib/session";
import { endSession, getSession, sessionSeconds, startSession, updatePassword } from "@/lib/mock/auth";
import { mockDashboard } from "@/lib/mock/dashboard";
import { handleCatalog } from "@/lib/mock/catalog-handlers";
import { handleMarketing } from "@/lib/mock/marketing-handlers";
import { handleSales } from "@/lib/mock/sales-handlers";
import { forbidden, notFound, problem } from "@/lib/mock/http";
import { hasPermission } from "@/lib/permissions";

async function handle(request: NextRequest, context: RouteContext<"/api/admin/v1/[...segments]">) {
  if (process.env.NEXT_PUBLIC_USE_MOCKS !== "1") return notFound();

  const { segments } = await context.params;
  const key = request.method + " " + segments.join("/");
  if (request.method !== "GET") {
    const origin = request.headers.get("origin");
    const host = request.headers.get("host");
    const sameOrigin = origin === request.nextUrl.origin ||
      origin === request.nextUrl.protocol + "//" + host;
    if (origin && !sameOrigin) return forbidden();
  }

  await setTimeout(95);
  if (request.headers.get("x-upping-mock-error") === "1" && process.env.UPPING_TEST_MOCK_ERRORS === "1") {
    return problem(503, "SERVICE_UNAVAILABLE", "Mock service unavailable");
  }

  const token = request.cookies.get(mockSessionCookie)?.value;
  if (key === "POST auth/login") {
    const input = await request.json().catch(() => null);
    const session = input && startSession(input);
    if (!session) return problem(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
    endSession(token);
    const response = NextResponse.json(session.user);
    response.cookies.set(mockSessionCookie, session.token, {
      httpOnly: true, maxAge: sessionSeconds, sameSite: "lax", path: "/",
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

  const user = getSession(token);
  if (!user) return problem(401, "UNAUTHENTICATED", "Sign in to continue");
  if (key === "GET auth/me") return NextResponse.json(user);
  if (key === "POST auth/change-password") {
    const fields = updatePassword(user.email, await request.json().catch(() => ({})) ?? {});
    return fields
      ? problem(422, "VALIDATION_ERROR", "Check the password fields", fields)
      : new NextResponse(null, { status: 204 });
  }
  if (key === "GET dashboard/summary") {
    return hasPermission(user, ["dashboard.view"]) ? NextResponse.json(mockDashboard(user)) : forbidden();
  }

  const [area, id, action] = segments;
  if (["orders","customers","reviews","newsletter"].includes(area)) return handleSales(request,user,area,id,action);
  if (area === "banners" || area === "announcements" || area === "offers" || area === "promo-codes") {
    return handleMarketing(request, user, area, id, action);
  }
  return handleCatalog(request, user, segments);
}

export { handle as GET, handle as POST, handle as PATCH, handle as DELETE };
