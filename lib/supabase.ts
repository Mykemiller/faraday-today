// Thin PostgREST client. Plain fetch keeps the dependency surface at zero and
// makes error handling explicit — every caller gets a Result<T>, never a throw.
import type { Result } from "./types";

function creds(): { url: string; key: string } | null {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return { url: url.replace(/\/$/, ""), key };
}

export async function pgSelect<T>(pathAndQuery: string): Promise<Result<T[]>> {
  const c = creds();
  if (!c) return { ok: false, error: "Supabase env vars not configured" };
  try {
    const res = await fetch(`${c.url}/rest/v1/${pathAndQuery}`, {
      headers: { apikey: c.key, Authorization: `Bearer ${c.key}` },
      cache: "no-store",
    });
    if (!res.ok) {
      return { ok: false, error: `Supabase ${res.status}: ${(await res.text()).slice(0, 200)}` };
    }
    return { ok: true, data: (await res.json()) as T[] };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Supabase fetch failed" };
  }
}

/** HEAD request with count=exact — returns the row count without transferring rows. */
export async function pgCount(pathAndQuery: string): Promise<Result<number>> {
  const c = creds();
  if (!c) return { ok: false, error: "Supabase env vars not configured" };
  try {
    const res = await fetch(`${c.url}/rest/v1/${pathAndQuery}`, {
      method: "HEAD",
      headers: {
        apikey: c.key,
        Authorization: `Bearer ${c.key}`,
        Prefer: "count=exact",
      },
      cache: "no-store",
    });
    if (!res.ok) return { ok: false, error: `Supabase ${res.status} on count` };
    const range = res.headers.get("content-range"); // e.g. "0-24/150" or "*/150"
    const total = range?.split("/")[1];
    if (total === undefined || Number.isNaN(Number(total))) {
      return { ok: false, error: "Supabase count header missing" };
    }
    return { ok: true, data: Number(total) };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Supabase count failed" };
  }
}
