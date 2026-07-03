// FAR-283 — "Today on Faraday". Single server-rendered pass, no client fetching.
import type { CSSProperties } from "react";
import { KNOWN_BLOCKERS } from "@/lib/blockers";
import { chicagoToday, fmtChicago } from "@/lib/chicago";
import { getDcMetrics } from "@/lib/metrics";
import { getPipelineHealth } from "@/lib/pipeline";
import { C } from "@/lib/tokens";
import type { AutomationStatus, DcMetrics, Result } from "@/lib/types";

export const dynamic = "force-dynamic";

const label: CSSProperties = {
  fontFamily: "var(--font-mono), monospace",
  fontSize: 11,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: C.sage,
};
const card: CSSProperties = {
  background: C.warmCream,
  border: `1px solid ${C.sage}33`,
  borderRadius: 6,
  padding: "16px 20px",
};
const bigNum: CSSProperties = {
  fontFamily: "var(--font-mono), monospace",
  fontSize: 40,
  fontWeight: 500,
  lineHeight: 1.1,
};
const th: CSSProperties = {
  ...label,
  textAlign: "left",
  padding: "8px 12px",
  borderBottom: `1px solid ${C.sage}55`,
};
const td: CSSProperties = {
  fontFamily: "var(--font-mono), monospace",
  fontSize: 13,
  padding: "7px 12px",
  borderBottom: `1px solid ${C.sage}22`,
};

function Unavailable({ what, error }: { what: string; error: string }) {
  return (
    <div style={{ ...card, borderLeft: `3px solid ${C.gold}` }}>
      <div style={label}>{what} — unavailable</div>
      <p style={{ fontFamily: "var(--font-mono), monospace", fontSize: 12, margin: "8px 0 0" }}>
        {error}
      </p>
    </div>
  );
}

function StatCard({ name, value, detail }: { name: string; value: string; detail?: string }) {
  return (
    <div style={card}>
      <div style={label}>{name}</div>
      <div style={bigNum}>{value}</div>
      {detail ? <div style={{ fontSize: 13, marginTop: 4 }}>{detail}</div> : null}
    </div>
  );
}

function DcSection({ metrics }: { metrics: Result<DcMetrics> }) {
  if (!metrics.ok) return <Unavailable what="Daily Challenge metrics" error={metrics.error} />;
  const m = metrics.data;
  return (
    <>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 12 }}>
        <StatCard name="Players today" value={String(m.playersToday)} detail={`${m.playsToday} plays`} />
        <StatCard
          name="High score today"
          value={m.highScoreToday === null ? "no data" : String(m.highScoreToday)}
          detail={
            m.highScoreToday === null
              ? "no scored plays yet today"
              : `${m.highScoreHandle ?? "(no handle)"} · ${m.highScorePuzzleType ?? ""}`
          }
        />
        <StatCard name="Active streaks" value={String(m.activeStreaks)} />
      </div>
      <table style={{ borderCollapse: "collapse", width: "100%", marginTop: 16 }}>
        <thead>
          <tr>
            <th style={th}>Puzzle</th>
            <th style={th}>Players</th>
            <th style={th}>High score</th>
            <th style={th}>By</th>
          </tr>
        </thead>
        <tbody>
          {m.perPuzzle.map((p) => (
            <tr key={p.puzzleType}>
              <td style={{ ...td, fontFamily: "var(--font-body), sans-serif", fontWeight: 500 }}>
                {p.puzzleType}
              </td>
              <td style={td}>{p.players}</td>
              <td style={td}>{p.highScore ?? "no data"}</td>
              <td style={td}>{p.highScoreHandle ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ ...label, marginTop: 8 }}>
        source: {m.source === "view" ? "metrics views" : "base tables (metrics views pending migration approval)"}
      </p>
    </>
  );
}

function FleetTable({ automations }: { automations: AutomationStatus[] }) {
  return (
    <table style={{ borderCollapse: "collapse", width: "100%" }}>
      <thead>
        <tr>
          <th style={th}>Auto ID</th>
          <th style={th}>Name</th>
          <th style={th}>Registry</th>
          <th style={th}>Last run (CT)</th>
          <th style={th}>Result</th>
        </tr>
      </thead>
      <tbody>
        {automations.map((a) => (
          <tr key={a.autoId}>
            <td style={td}>{a.autoId}</td>
            <td style={{ ...td, fontFamily: "var(--font-body), sans-serif" }}>{a.name}</td>
            <td style={td}>{a.registryStatus}</td>
            <td style={td}>{fmtChicago(a.lastRunAt)}</td>
            <td
              style={{
                ...td,
                color: a.lastRunSuccess === false ? "#8a2a12" : a.lastRunSuccess === true ? C.forest : C.nearBlack,
                fontWeight: a.lastRunSuccess === false ? 600 : 400,
              }}
            >
              {a.lastRunSuccess === null ? "no runs logged" : a.lastRunSuccess ? "pass" : "FAIL"}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default async function Page() {
  const [metrics, pipeline] = await Promise.all([getDcMetrics(), getPipelineHealth()]);

  return (
    <main style={{ maxWidth: 1000, margin: "0 auto", padding: "40px 24px 80px" }}>
      <header style={{ borderBottom: `2px solid ${C.forest}`, paddingBottom: 16, marginBottom: 32 }}>
        <div style={label}>Faraday internal ops · {chicagoToday()} (America/Chicago)</div>
        <h1
          style={{
            fontFamily: "var(--font-display), serif",
            fontWeight: 600,
            fontSize: 36,
            color: C.forest,
            margin: "8px 0 0",
          }}
        >
          Today on Faraday
        </h1>
      </header>

      <section style={{ marginBottom: 40 }}>
        <h2 style={{ fontFamily: "var(--font-display), serif", color: C.forest, fontSize: 22 }}>
          Daily Challenge
        </h2>
        <DcSection metrics={metrics} />
      </section>

      <section style={{ marginBottom: 40 }}>
        <h2 style={{ fontFamily: "var(--font-display), serif", color: C.forest, fontSize: 22 }}>
          Pipeline health
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 12,
            marginBottom: 16,
          }}
        >
          {pipeline.backlogPending.ok ? (
            <StatCard name="Enrich backlog (pending)" value={String(pipeline.backlogPending.data)} />
          ) : (
            <Unavailable what="Enrich backlog" error={pipeline.backlogPending.error} />
          )}
          {pipeline.backlogFailed.ok ? (
            <StatCard name="Enrich failed" value={String(pipeline.backlogFailed.data)} />
          ) : (
            <Unavailable what="Enrich failed count" error={pipeline.backlogFailed.error} />
          )}
        </div>
        {pipeline.automations.ok ? (
          <FleetTable automations={pipeline.automations.data} />
        ) : (
          <Unavailable what="Crawler fleet status" error={pipeline.automations.error} />
        )}
      </section>

      <section>
        <h2 style={{ fontFamily: "var(--font-display), serif", color: C.forest, fontSize: 22 }}>
          Known blockers
        </h2>
        <ul style={{ fontFamily: "var(--font-mono), monospace", fontSize: 13, lineHeight: 1.9 }}>
          {KNOWN_BLOCKERS.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </section>
    </main>
  );
}
