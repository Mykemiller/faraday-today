// Shared-secret gate (FAR-283): every page request must carry ?k=<TODAY_ACCESS_KEY>.
// /api/digest is excluded — it authenticates with CRON_SECRET in its route handler.
import { NextResponse, type NextRequest } from "next/server";

function timingSafeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) diff |= ab[i] ^ bb[i];
  return diff === 0;
}

export function middleware(req: NextRequest): NextResponse {
  const expected = process.env.TODAY_ACCESS_KEY;
  const provided = req.nextUrl.searchParams.get("k");
  // Fail closed when the key isn't configured yet.
  if (!expected || !provided || !timingSafeEqualStr(provided, expected)) {
    return new NextResponse(
      "<!doctype html><html><head><title>401</title></head><body style=\"font-family:monospace;background:#141210;color:#EEE6DA;display:grid;place-items:center;height:100vh;margin:0\"><p>401 — access key required</p></body></html>",
      { status: 401, headers: { "content-type": "text/html; charset=utf-8" } },
    );
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!api|_next|favicon.ico).*)"],
};
