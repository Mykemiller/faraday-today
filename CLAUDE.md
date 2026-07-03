# faraday-today — project invariants

Internal-only ops dashboard + daily digest for Myke. **Not a subscriber surface.**

## Invariants

- **FAR-119: zero fabricated numbers.** A failed query renders "unavailable"; an empty metric renders "no data". Never estimate, never placeholder with plausible values.
- **Brand tokens are locked** — only the `C` object in [lib/tokens.ts](lib/tokens.ts) (Forest, Gold, Warm Cream, Warm White, Near Black, Sage). Fonts: IBM Plex Serif (display), Bricolage Grotesque (body), IBM Plex Mono (data/labels). No photography, no decorative icons.
- **Secrets only via env vars.** Never read/write `.env*` into context; `.env.example` documents names without values.
- **Schema changes ship as migration files in PRs, never applied without Myke sign-off.**
- **Airtable reads use field IDs** (`returnFieldsByFieldId=true`), never field names. Registry field IDs live in [lib/types.ts](lib/types.ts).
- **AUTO-121–127 and AUTO-027–032 are reserved automation IDs** — never create or reassign registry IDs from this repo.
- All timestamps render America/Chicago. Page is one server-rendered pass — no client-side data fetching.
- Branch + PR only; no direct production deploys.

## Data sources

- Supabase `ycadmmngkdhvpcsrcuaq`: `dc_completions`, `dc_subscribers` (DC metrics); `automation_health_log`, `artifacts.enrich_status` (pipeline).
- Airtable base `appxfti7VuoHYUeu6`, table `tbl1ef6FgxUc3Uevg` (Automation Registry roster).
- Resend, sender domain `send.faraday-intelligence.ai` (unchanged — faraday-stuff.com is NOT a Resend domain).

## Changelog

- 2026-07-03 — Initial build (FAR-282/283/284): metrics layer with view-first/base-table-fallback, key-gated dashboard, Resend digest cron (06:00 CT via dual UTC crons + local-hour guard), metrics-views migration file (pending Myke approval). Built by Claude Code.
