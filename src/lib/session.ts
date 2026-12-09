export const mockSessionCookie = "upping_admin_mock_session";

export function sessionCookieName() {
  return process.env.NEXT_PUBLIC_USE_MOCKS === "1" && !process.env.ADMIN_REAL_GROUPS?.trim() ? mockSessionCookie : process.env.ADMIN_SESSION_COOKIE;
}

export function safeReturnPath(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || /^\/[\\/]/.test(value) || /[\\\u0000-\u001f\u007f]/.test(value)) return "/";
  const target = new URL(value, "https://admin.invalid");
  if (target.origin !== "https://admin.invalid" || /^\/(?:login|api)(?:\/|$)/.test(target.pathname)) return "/";
  return target.pathname + target.search + target.hash;
}
