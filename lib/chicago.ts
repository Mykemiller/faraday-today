// All Faraday ops timestamps render in America/Chicago (per FAR-283 spec).
const TZ = "America/Chicago";

/** Chicago-local calendar date, YYYY-MM-DD. */
export function chicagoToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(new Date());
}

/** Chicago-local date N days before today, YYYY-MM-DD. */
export function chicagoDaysAgo(days: number): string {
  const d = new Date(Date.now() - days * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d);
}

/** Chicago-local hour of day, 0–23. */
export function chicagoHour(): number {
  return Number(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(new Date()),
  );
}

/** Render an ISO timestamp as a Chicago-local human string, e.g. "Jul 3, 2026, 2:00 AM CDT". */
export function fmtChicago(iso: string | null): string {
  if (!iso) return "never";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "invalid timestamp";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(d);
}
