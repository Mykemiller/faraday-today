// FAR-282 — Daily Challenge metrics layer.
//
// Preferred path: the migration views in supabase/migrations/ (v_dc_today_totals,
// v_dc_today_by_puzzle). Until Myke approves/applies that migration, the views
// don't exist, so we fall back to reading today's rows from the base tables
// (dc_completions, dc_subscribers) and aggregating here. The result carries a
// `source` marker so the page can say which path served it.
import { chicagoDaysAgo, chicagoToday } from "./chicago";
import { pgCount, pgSelect } from "./supabase";
import type {
  DcCompletionRow,
  DcMetrics,
  DcSubscriberHandleRow,
  PuzzleDayStat,
  Result,
  ViewPerPuzzleRow,
  ViewTotalsRow,
} from "./types";
import { PUZZLE_TYPES } from "./types";

export async function getDcMetrics(): Promise<Result<DcMetrics>> {
  const fromViews = await tryViews();
  if (fromViews.ok) return fromViews;
  return computeFromBaseTables();
}

async function tryViews(): Promise<Result<DcMetrics>> {
  const [totals, perPuzzle] = await Promise.all([
    pgSelect<ViewTotalsRow>("v_dc_today_totals?select=*"),
    pgSelect<ViewPerPuzzleRow>("v_dc_today_by_puzzle?select=*"),
  ]);
  if (!totals.ok) return totals;
  if (!perPuzzle.ok) return perPuzzle;
  const t = totals.data[0];
  if (!t) return { ok: false, error: "v_dc_today_totals returned no rows" };
  return {
    ok: true,
    data: {
      date: chicagoToday(),
      playsToday: t.plays,
      playersToday: t.players,
      highScoreToday: t.high_score,
      highScoreHandle: t.high_score_handle,
      highScorePuzzleType: t.high_score_puzzle_type,
      activeStreaks: t.active_streaks,
      perPuzzle: withAllPuzzleTypes(
        perPuzzle.data.map((r) => ({
          puzzleType: r.puzzle_type,
          players: r.players,
          highScore: r.high_score,
          highScoreHandle: r.high_score_handle,
        })),
      ),
      source: "view",
    },
  };
}

async function computeFromBaseTables(): Promise<Result<DcMetrics>> {
  const today = chicagoToday();
  const [completions, streaks] = await Promise.all([
    pgSelect<DcCompletionRow>(
      `dc_completions?select=subscriber_id,puzzle_type,score&puzzle_date=eq.${today}&limit=10000`,
    ),
    // A streak is "active" if it survived through yesterday or has already played today.
    pgCount(
      `dc_subscribers?select=id&play_streak=gte.1&play_streak_last_day=gte.${chicagoDaysAgo(1)}`,
    ),
  ]);
  if (!completions.ok) return completions;
  if (!streaks.ok) return streaks;

  const rows = completions.data;
  const players = new Set(rows.map((r) => r.subscriber_id));

  let top: DcCompletionRow | null = null;
  for (const r of rows) {
    if (r.score !== null && (top === null || top.score === null || r.score > top.score)) top = r;
  }

  const handle = top ? await lookupHandle(top.subscriber_id) : null;

  const byType = new Map<string, { players: Set<string>; top: DcCompletionRow | null }>();
  for (const r of rows) {
    const entry = byType.get(r.puzzle_type) ?? { players: new Set<string>(), top: null };
    entry.players.add(r.subscriber_id);
    if (r.score !== null && (entry.top === null || entry.top.score === null || r.score > entry.top.score)) {
      entry.top = r;
    }
    byType.set(r.puzzle_type, entry);
  }

  const perPuzzle: PuzzleDayStat[] = [];
  for (const [puzzleType, entry] of byType) {
    perPuzzle.push({
      puzzleType,
      players: entry.players.size,
      highScore: entry.top?.score ?? null,
      highScoreHandle: entry.top ? await lookupHandle(entry.top.subscriber_id) : null,
    });
  }

  return {
    ok: true,
    data: {
      date: today,
      playsToday: rows.length,
      playersToday: players.size,
      highScoreToday: top?.score ?? null,
      highScoreHandle: handle,
      highScorePuzzleType: top?.puzzle_type ?? null,
      activeStreaks: streaks.data,
      perPuzzle: withAllPuzzleTypes(perPuzzle),
      source: "fallback",
    },
  };
}

const handleCache = new Map<string, string | null>();

async function lookupHandle(subscriberId: string): Promise<string | null> {
  if (handleCache.has(subscriberId)) return handleCache.get(subscriberId) ?? null;
  const res = await pgSelect<DcSubscriberHandleRow>(
    `dc_subscribers?select=id,handle&id=eq.${subscriberId}&limit=1`,
  );
  const handle = res.ok ? (res.data[0]?.handle ?? null) : null;
  handleCache.set(subscriberId, handle);
  return handle;
}

/** Ensure all seven puzzle types appear, with explicit zero/no-data rows for silent ones. */
function withAllPuzzleTypes(present: PuzzleDayStat[]): PuzzleDayStat[] {
  const byName = new Map(present.map((p) => [p.puzzleType, p]));
  const known: PuzzleDayStat[] = PUZZLE_TYPES.map(
    (t) => byName.get(t) ?? { puzzleType: t, players: 0, highScore: null, highScoreHandle: null },
  );
  // Preserve any puzzle types in the data that aren't in the canonical list.
  const extras = present.filter((p) => !(PUZZLE_TYPES as readonly string[]).includes(p.puzzleType));
  return [...known, ...extras];
}
