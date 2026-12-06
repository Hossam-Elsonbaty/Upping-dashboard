import { NextResponse } from "next/server";

export function problem(status: number, code: string, message: string, fields?: Record<string, string>) {
  return NextResponse.json({ error: { code, message, fields } }, { status });
}

export const notFound = () => problem(404, "NOT_FOUND", "Resource not found");
export const forbidden = () => problem(403, "FORBIDDEN", "You do not have access to this resource");
