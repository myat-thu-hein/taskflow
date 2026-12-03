/**
 * Day boundaries in the user's time zone.
 * `tzOffset` is the browser's Date.getTimezoneOffset() (e.g. -420 for Bangkok, UTC+7).
 */
export function dayRange(tzOffset: number, now = new Date()) {
  const offsetMs = tzOffset * 60_000;
  const local = new Date(now.getTime() - offsetMs); // "wall clock" time stored in UTC fields
  local.setUTCHours(0, 0, 0, 0);
  const start = new Date(local.getTime() + offsetMs);
  const end = new Date(start.getTime() + 24 * 60 * 60_000);
  return { start, end };
}

export function parseTz(v: string | null) {
  const n = Number(v);
  return Number.isFinite(n) && Math.abs(n) <= 840 ? n : 0;
}
