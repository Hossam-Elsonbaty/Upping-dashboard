import { isStaging } from "@/lib/app-env";

export function GET() {
  if (!isStaging()) return new Response(null, { status: 404 });
  return new Response("User-agent: *\nDisallow: /\n", {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}
