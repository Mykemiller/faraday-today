// FAR-283 — intelligence pipeline health.
// Fleet roster comes from the Airtable Automation Registry (names, IDs, status);
// run outcomes come from Supabase automation_health_log; backlog from artifacts.
import { pgCount, pgSelect } from "./supabase";
import type {
  AirtableListResponse,
  AutomationStatus,
  HealthLogRow,
  PipelineHealth,
  Result,
} from "./types";
import { AIRTABLE_BASE_ID, AIRTABLE_REGISTRY_TABLE_ID, REGISTRY_FIELDS } from "./types";

export async function getPipelineHealth(): Promise<{
  automations: Result<AutomationStatus[]>;
  backlogPending: Result<number>;
  backlogFailed: Result<number>;
}> {
  const [automations, backlogPending, backlogFailed] = await Promise.all([
    getFleetStatus(),
    pgCount("artifacts?select=artifact_id&enrich_status=eq.pending"),
    pgCount("artifacts?select=artifact_id&enrich_status=eq.failed"),
  ]);
  return { automations, backlogPending, backlogFailed };
}

async function getFleetStatus(): Promise<Result<AutomationStatus[]>> {
  const [registry, runs] = await Promise.all([fetchRegistry(), fetchLatestRuns()]);
  if (!registry.ok) return registry;
  // Health log failing shouldn't blank the whole fleet — degrade to roster-only.
  const latest = runs.ok ? runs.data : new Map<string, HealthLogRow>();

  const fleet: AutomationStatus[] = registry.data.map((r) => {
    const run = latest.get(r.autoId);
    return {
      autoId: r.autoId,
      name: r.name,
      registryStatus: r.status,
      lastRunAt: run?.run_completed_at ?? run?.run_started_at ?? null,
      lastRunSuccess: run?.success ?? null,
    };
  });
  fleet.sort((a, b) => a.autoId.localeCompare(b.autoId, undefined, { numeric: true }));
  return { ok: true, data: fleet };
}

interface RegistryEntry {
  autoId: string;
  name: string;
  status: string;
}

async function fetchRegistry(): Promise<Result<RegistryEntry[]>> {
  const key = process.env.AIRTABLE_API_KEY;
  if (!key) return { ok: false, error: "AIRTABLE_API_KEY not configured" };
  const entries: RegistryEntry[] = [];
  let offset: string | undefined;
  try {
    do {
      const params = new URLSearchParams({ returnFieldsByFieldId: "true", pageSize: "100" });
      for (const f of Object.values(REGISTRY_FIELDS)) params.append("fields[]", f);
      if (offset) params.set("offset", offset);
      const res = await fetch(
        `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${AIRTABLE_REGISTRY_TABLE_ID}?${params}`,
        { headers: { Authorization: `Bearer ${key}` }, cache: "no-store" },
      );
      if (!res.ok) {
        return { ok: false, error: `Airtable ${res.status}: ${(await res.text()).slice(0, 200)}` };
      }
      const page = (await res.json()) as AirtableListResponse;
      for (const rec of page.records) {
        const autoId = rec.fields[REGISTRY_FIELDS.autoId];
        const name = rec.fields[REGISTRY_FIELDS.autoName];
        const status = rec.fields[REGISTRY_FIELDS.status];
        if (typeof autoId !== "string" || autoId.length === 0) continue;
        entries.push({
          autoId,
          name: typeof name === "string" ? name : autoId,
          status: typeof status === "string" ? status : "unknown",
        });
      }
      offset = page.offset;
    } while (offset);
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Airtable fetch failed" };
  }
  return { ok: true, data: entries };
}

async function fetchLatestRuns(): Promise<Result<Map<string, HealthLogRow>>> {
  // Most recent 1000 log rows comfortably cover one latest run per automation
  // (~120 automations, most logging once daily).
  const res = await pgSelect<HealthLogRow>(
    "automation_health_log?select=auto_id,run_started_at,run_completed_at,success&order=run_started_at.desc.nullslast&limit=1000",
  );
  if (!res.ok) return res;
  const latest = new Map<string, HealthLogRow>();
  for (const row of res.data) {
    if (!latest.has(row.auto_id)) latest.set(row.auto_id, row);
  }
  return { ok: true, data: latest };
}
