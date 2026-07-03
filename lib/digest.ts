// FAR-284 — daily email digest. One email via Resend; failed metric queries
// render as "unavailable" sections — never a silent skip, never a fabricated number.
import { chicagoToday, fmtChicago } from "./chicago";
import { getDcMetrics } from "./metrics";
import { getPipelineHealth } from "./pipeline";
import { KNOWN_BLOCKERS } from "./blockers";
import { C } from "./tokens";
import type { Result } from "./types";

const FROM = "Today on Faraday <today@send.faraday-intelligence.ai>";
const DEFAULT_TO = "mykemiller@gmail.com";

export interface DigestOutcome {
  sent: boolean;
  subject: string;
  detail: string;
}

export async function sendDailyDigest(): Promise<DigestOutcome> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { sent: false, subject: "", detail: "RESEND_API_KEY not configured" };

  const [metrics, pipeline] = await Promise.all([getDcMetrics(), getPipelineHealth()]);

  const subject = metrics.ok
    ? `Today on Faraday — ${metrics.data.playsToday} plays, high score ${metrics.data.highScoreToday ?? "n/a"}`
    : "Today on Faraday — DC metrics unavailable";

  const siteUrl = process.env.SITE_URL ?? "https://today.faraday-stuff.com";
  const accessKey = process.env.TODAY_ACCESS_KEY ?? "";
  const link = `${siteUrl}/?k=${encodeURIComponent(accessKey)}`;

  const mono = `font-family:'IBM Plex Mono',monospace;`;
  const sectionTitle = `font-family:'IBM Plex Serif',serif;color:${C.forest};font-size:18px;margin:24px 0 8px;`;

  let dcHtml: string;
  if (metrics.ok) {
    const m = metrics.data;
    const rows = m.perPuzzle
      .map(
        (p) =>
          `<tr><td style="${mono}padding:4px 12px 4px 0">${p.puzzleType}</td><td style="${mono}padding:4px 12px 4px 0">${p.players}</td><td style="${mono}padding:4px 12px 4px 0">${p.highScore ?? "no data"}</td><td style="${mono}padding:4px 0">${p.highScoreHandle ?? "—"}</td></tr>`,
      )
      .join("");
    dcHtml = `
      <p style="${mono}font-size:14px">
        Players today: <strong>${m.playersToday}</strong> (${m.playsToday} plays)<br/>
        High score: <strong>${m.highScoreToday ?? "no data"}</strong>${m.highScoreToday !== null ? ` — ${m.highScoreHandle ?? "(no handle)"} on ${m.highScorePuzzleType ?? "?"}` : ""}<br/>
        Active streaks: <strong>${m.activeStreaks}</strong>
      </p>
      <table style="border-collapse:collapse;font-size:13px">
        <tr><th style="${mono}text-align:left;padding-right:12px">Puzzle</th><th style="${mono}text-align:left;padding-right:12px">Players</th><th style="${mono}text-align:left;padding-right:12px">High</th><th style="${mono}text-align:left">By</th></tr>
        ${rows}
      </table>`;
  } else {
    dcHtml = unavailable("Daily Challenge metrics", metrics.error);
  }

  let fleetHtml: string;
  if (pipeline.automations.ok) {
    const fleet = pipeline.automations.data;
    const failing = fleet.filter((a) => a.lastRunSuccess === false);
    fleetHtml = `<p style="${mono}font-size:14px">${fleet.length} automations in registry · ${failing.length} failing</p>`;
    if (failing.length > 0) {
      fleetHtml += `<ul style="${mono}font-size:13px">${failing
        .map((a) => `<li><strong>${a.autoId}</strong> ${a.name} — last run ${fmtChicago(a.lastRunAt)}</li>`)
        .join("")}</ul>`;
    }
  } else {
    fleetHtml = unavailable("Crawler fleet status", pipeline.automations.error);
  }

  const backlogHtml = `<p style="${mono}font-size:14px">
    Enrich backlog: ${fmtCount(pipeline.backlogPending)} pending · ${fmtCount(pipeline.backlogFailed)} failed
  </p>`;

  const html = `
  <div style="background:${C.warmWhite};color:${C.nearBlack};padding:32px;font-family:'Bricolage Grotesque',sans-serif">
    <p style="${mono}font-size:11px;letter-spacing:0.12em;text-transform:uppercase;color:${C.sage}">Faraday internal ops · ${chicagoToday()} (America/Chicago)</p>
    <h1 style="font-family:'IBM Plex Serif',serif;color:${C.forest};font-size:26px;margin:4px 0 16px">Today on Faraday</h1>
    <h2 style="${sectionTitle}">Daily Challenge</h2>
    ${dcHtml}
    <h2 style="${sectionTitle}">Pipeline health</h2>
    ${fleetHtml}
    ${backlogHtml}
    <h2 style="${sectionTitle}">Known blockers</h2>
    <ul style="${mono}font-size:13px">${KNOWN_BLOCKERS.map((b) => `<li>${b}</li>`).join("")}</ul>
    <p style="margin-top:28px"><a href="${link}" style="color:${C.gold}">Open the dashboard</a></p>
  </div>`;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: FROM,
        to: [process.env.DIGEST_TO ?? DEFAULT_TO],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      return { sent: false, subject, detail: `Resend ${res.status}: ${(await res.text()).slice(0, 300)}` };
    }
    return { sent: true, subject, detail: "delivered to Resend" };
  } catch (e) {
    return { sent: false, subject, detail: e instanceof Error ? e.message : "Resend call failed" };
  }
}

function unavailable(what: string, error: string): string {
  return `<p style="font-family:'IBM Plex Mono',monospace;font-size:13px;border-left:3px solid ${C.gold};padding-left:10px">${what}: <strong>unavailable</strong> — ${escapeHtml(error)}</p>`;
}

function fmtCount(r: Result<number>): string {
  return r.ok ? String(r.data) : "unavailable";
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
