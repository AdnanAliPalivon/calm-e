/**
 * Civil time ↔ UTC using the browser's IANA time-zone database (Intl), which
 * carries historical offsets and daylight-saving rules. Gaps (clocks jump
 * forward) and overlaps (clocks fall back) are reported, never silently
 * resolved. Historical accuracy is only as good as tzdata: before about 1970
 * many zones are approximations ("LMT" before standard time was adopted).
 */
import type { DateKey } from "./types";

const fmtCache = new Map<string, Intl.DateTimeFormat>();
function fmt(tz: string) {
  let f = fmtCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", era: "short" });
    fmtCache.set(tz, f);
  }
  return f;
}

/** Offset of `tz` from UTC at an instant, in minutes (east positive). */
export function offsetAt(tz: string, utcMs: number): number {
  const parts = Object.fromEntries(fmt(tz).formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]));
  let y = Number(parts.year);
  if (parts.era === "BC" || parts.era === "B") y = 1 - y;
  const asUtc = Date.UTC(y, Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  const whole = Math.floor(utcMs / 1000) * 1000;
  return Math.round((asUtc - whole) / 60000);
}

export interface CivilResolution {
  /** UTC instants matching the civil time: one normally, two in an overlap, none in a gap */
  candidates: { utc: Date; offsetMinutes: number }[];
  kind: "exact" | "ambiguous" | "nonexistent";
  /** for a gap: the instant obtained by applying the offset in force just before it */
  gapShifted?: { utc: Date; offsetMinutes: number };
}

/** Resolve a civil date and time ("HH:MM" or "HH:MM:SS") in `tz` to UTC. */
export function civilToUtc(date: DateKey, time: string, tz: string): CivilResolution {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm, ss = 0] = time.split(":").map(Number);
  const t = new Date(Date.UTC(2000, 0, 1, hh, mm, ss));
  t.setUTCFullYear(y, m - 1, d); // setUTCFullYear avoids Date.UTC's 0–99 → 1900s mapping
  const local = t.getTime();
  const offsets = new Set<number>();
  for (const probe of [-36, -12, 0, 12, 36]) offsets.add(offsetAt(tz, local + probe * 3600000));
  const candidates: { utc: Date; offsetMinutes: number }[] = [];
  for (const o of offsets) {
    const utc = local - o * 60000;
    if (offsetAt(tz, utc) === o && !candidates.some((c) => c.utc.getTime() === utc)) candidates.push({ utc: new Date(utc), offsetMinutes: o });
  }
  candidates.sort((a, b) => a.utc.getTime() - b.utc.getTime());
  if (candidates.length === 1) return { candidates, kind: "exact" };
  if (candidates.length > 1) return { candidates, kind: "ambiguous" };
  const before = offsetAt(tz, local - 36 * 3600000);
  const utc = local - before * 60000;
  return { candidates, kind: "nonexistent", gapShifted: { utc: new Date(utc), offsetMinutes: before } };
}

export function formatOffset(min: number): string {
  const s = min < 0 ? "−" : "+";
  const a = Math.abs(min);
  return `UTC${s}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
}

/** Julian Day (UT) of a Date. */
export const julianDay = (d: Date) => d.getTime() / 86400000 + 2440587.5;
export const fromJulianDay = (jd: number) => new Date((jd - 2440587.5) * 86400000);

/** Civil date key of an instant in a zone. */
export function keyIn(tz: string, d: Date): DateKey {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(d).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}` as DateKey;
}

/** Local "HH:MM" of an instant in a zone. */
export function hhmmIn(tz: string, d: Date): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
}

/** UTC instant of local midnight starting `date` in `tz` (the first instant of that civil day). */
export function startOfDayUtc(date: DateKey, tz: string): Date {
  const r = civilToUtc(date, "00:00", tz);
  return (r.candidates[0] ?? r.gapShifted!).utc;
}
