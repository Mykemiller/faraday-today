// FAR-284 — cron endpoint for the daily digest.
//
// Vercel Cron runs in UTC only, and 06:00 America/Chicago is 11:00 UTC (CDT)
// or 12:00 UTC (CST). vercel.json schedules BOTH hours and this route no-ops
// unless the Chicago-local hour is actually 6 — DST-proof without manual edits.
import { NextResponse, type NextRequest } from "next/server";
import { chicagoHour } from "@/lib/chicago";
import { sendDailyDigest } from "@/lib/digest";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  // ?force=1 allows a manual authenticated trigger outside the 06:00 window.
  const force = req.nextUrl.searchParams.get("force") === "1";
  if (!force && chicagoHour() !== 6) {
    return NextResponse.json({ skipped: true, reason: "outside 06:00 America/Chicago window" });
  }

  const outcome = await sendDailyDigest();
  return NextResponse.json(outcome, { status: outcome.sent ? 200 : 502 });
}
