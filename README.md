# faraday-today

**Today on Faraday** — internal-only, Myke-facing daily ops summary. Covers FAR-282 (metrics layer), FAR-283 (dashboard), FAR-284 (email digest). Deployed at `today.faraday-stuff.com`.

Not a subscriber surface. FAR-119 applies: zero fabricated numbers — every failed query renders an explicit "unavailable" state, every empty metric says "no data".

## What it shows

- **Daily Challenge** — players today (unique, aggregate + per puzzle type), high score today (with handle), active streaks. Source: Supabase `ycadmmngkdhvpcsrcuaq` (`dc_completions`, `dc_subscribers`).
- **Pipeline health** — crawler fleet last-run/pass-fail (Airtable Automation Registry roster × Supabase `automation_health_log`), `enrich-artifacts` backlog counts (`artifacts.enrich_status`), static known-blockers list ([lib/blockers.ts](lib/blockers.ts)).
- **Daily digest** — Vercel Cron hits `/api/digest`; one Resend email at 06:00 America/Chicago (dual UTC cron entries + local-hour guard for DST).

## Access

Every page request needs `?k=<TODAY_ACCESS_KEY>`; anything else gets a minimal 401 (see [middleware.ts](middleware.ts)). `/api/digest` authenticates with `CRON_SECRET` instead.

## Env vars

See [.env.example](.env.example). All secrets live in Vercel env vars — never hardcoded, never committed.

## Metrics views (governance)

[supabase/migrations/20260703000000_today_metrics_views.sql](supabase/migrations/20260703000000_today_metrics_views.sql) creates `v_dc_today_totals` / `v_dc_today_by_puzzle`. **Not applied** — requires Myke sign-off. The data layer tries the views first and falls back to base-table computation until they exist; the page labels which path served it.

## Develop

```
npm install
npm run dev      # http://localhost:3000/?k=<TODAY_ACCESS_KEY from .env.local>
npm run build
```
