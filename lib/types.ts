// Data-layer types for FAR-282/283/284. No `any` — every external payload is typed.

/** Wrapper for every external fetch: either real data or an explicit failure. */
export type Result<T> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export const PUZZLE_TYPES = [
  "Rackl",
  "Signal Drop",
  "The Stack",
  "Circuit",
  "The Brief",
  "Dark Fiber",
  "Frequency",
] as const;
export type PuzzleType = (typeof PUZZLE_TYPES)[number];

export interface PuzzleDayStat {
  puzzleType: string;
  players: number;
  highScore: number | null;
  highScoreHandle: string | null;
}

export interface DcMetrics {
  /** Chicago-local date the metrics cover, YYYY-MM-DD */
  date: string;
  playsToday: number;
  playersToday: number;
  highScoreToday: number | null;
  highScoreHandle: string | null;
  highScorePuzzleType: string | null;
  perPuzzle: PuzzleDayStat[];
  activeStreaks: number;
  /** "view" when served by the migration views, "fallback" when computed from base tables */
  source: "view" | "fallback";
}

export interface AutomationStatus {
  autoId: string;
  name: string;
  registryStatus: string;
  lastRunAt: string | null;
  lastRunSuccess: boolean | null;
}

export interface PipelineHealth {
  automations: AutomationStatus[];
  enrichBacklogPending: number;
  enrichBacklogFailed: number;
}

// Raw row shapes returned by Supabase PostgREST

export interface DcCompletionRow {
  subscriber_id: string;
  puzzle_type: string;
  score: number | null;
}

export interface DcSubscriberHandleRow {
  id: string;
  handle: string | null;
}

export interface HealthLogRow {
  auto_id: string;
  run_started_at: string | null;
  run_completed_at: string | null;
  success: boolean | null;
}

export interface ViewPerPuzzleRow {
  puzzle_type: string;
  players: number;
  high_score: number | null;
  high_score_handle: string | null;
}

export interface ViewTotalsRow {
  plays: number;
  players: number;
  high_score: number | null;
  high_score_handle: string | null;
  high_score_puzzle_type: string | null;
  active_streaks: number;
}

// Airtable Automation Registry (base appxfti7VuoHYUeu6, table tbl1ef6FgxUc3Uevg).
// Reads use field IDs, not names (returnFieldsByFieldId=true).
export const AIRTABLE_BASE_ID = "appxfti7VuoHYUeu6";
export const AIRTABLE_REGISTRY_TABLE_ID = "tbl1ef6FgxUc3Uevg";
export const REGISTRY_FIELDS = {
  autoName: "fldMo8drJopsNm6wB",
  autoId: "fldUqqRnGeOQzyr7j",
  status: "fldk6NPtWxxhcH5Qi",
} as const;

export interface AirtableRegistryRecord {
  id: string;
  fields: {
    [K in (typeof REGISTRY_FIELDS)[keyof typeof REGISTRY_FIELDS]]?: unknown;
  };
}

export interface AirtableListResponse {
  records: AirtableRegistryRecord[];
  offset?: string;
}
