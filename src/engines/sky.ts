/**
 * One day's sky as minutes of the local day, for drawing the dial. All times
 * come from the astronomy engine; nothing here estimates a sun time.
 */
import { moonNow as moonNowA, moonTimes, nextFullMoon, sunAltitude as sunAlt, sunDay, type Place } from "./astronomy";
import { hhmmIn } from "./time";
import type { DateKey } from "./types";

export interface DaySky {
  sunrise: number | null;
  sunset: number | null;
  civilDawn: number | null;
  civilDusk: number | null;
  astroDawn: number | null;
  astroDusk: number | null;
  dayLength: number;
  polar: "day" | "night" | null;
}

export function minutesIn(tz: string, d: Date | null): number | null {
  if (!d) return null;
  const [h, m] = hhmmIn(tz, d).split(":").map(Number);
  return h * 60 + m;
}

export function daySky(date: DateKey, p: Place): DaySky {
  const s = sunDay(date, p);
  const at = (d: Date | null) => minutesIn(p.tz, d);
  return {
    sunrise: at(s.sunrise), sunset: at(s.sunset), civilDawn: at(s.civilDawn), civilDusk: at(s.civilDusk),
    astroDawn: at(s.astronomicalDawn), astroDusk: at(s.astronomicalDusk), dayLength: s.dayLengthMinutes, polar: s.polar,
  };
}

/** Is the sun up at minute `m`? Uses the engine's events; polar days and nights hold all day. */
export function sunUp(sky: DaySky, m: number): boolean {
  if (sky.sunrise != null && sky.sunset != null) return sky.sunrise < sky.sunset ? m >= sky.sunrise && m < sky.sunset : m >= sky.sunrise || m < sky.sunset;
  if (sky.sunrise != null) return m >= sky.sunrise;
  if (sky.sunset != null) return m < sky.sunset;
  return sky.polar === "day";
}

export { moonAltitude, moonNow, moonShows, sunAltitude } from "./astronomy";

/** The usual name for a moon phase angle from the engine. */
export function moonName(phase: number): string {
  const p = ((phase % 360) + 360) % 360;
  if (p < 6 || p >= 354) return "New moon";
  if (p < 84) return "Waxing crescent";
  if (p < 96) return "First quarter";
  if (p < 174) return "Waxing gibbous";
  if (p < 186) return "Full moon";
  if (p < 264) return "Waning gibbous";
  if (p < 276) return "Last quarter";
  return "Waning crescent";
}

const clock = (tz: string, d: Date | null) => {
  const m = minutesIn(tz, d);
  return m == null ? "—" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};

/** One line about the moon tonight, all from the engine: up or set, its next rise or set, its phase. */
export function moonLine(at: Date, p: Place & { tz: string }): string {
  const t = moonTimes(at, p), m = moonNowA(at);
  const phase = `${moonName(m.phase).toLowerCase()}, ${Math.round(m.lit * 100)}% lit`;
  if (t.up) return `Moon up · sets ${clock(p.tz, t.set)} · ${phase}`;
  return `${t.set ? `Moon set ${clock(p.tz, t.set)} · ` : "Moon down · "}rises ${clock(p.tz, t.rise)} · ${phase}`;
}

export type TipKind = "moon" | "star" | "sun" | "sunrise" | "sunset";

/** The few words in the bubble when one of the dial's sky marks is tapped. All from the engine. */
export function skyTip(kind: TipKind, at: Date, p: Place & { tz: string }): { title: string; line: string } {
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: p.tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(at) as DateKey;
  const sky = daySky(day, p);
  const hmm = (m: number | null) => (m == null ? "—" : `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  if (kind === "sunrise") return { title: `Sunrise ${hmm(sky.sunrise)}`, line: "The sun clears the horizon" };
  if (kind === "sunset") return { title: `Sunset ${hmm(sky.sunset)}`, line: "The sun drops below the horizon" };
  if (kind === "sun") return { title: "The sun", line: `${Math.round(sunAlt(at, p))}° up · sets ${hmm(sky.sunset)}` };
  const m = moonNowA(at);
  if (kind === "star") {
    const t = moonTimes(at, p);
    return { title: "No moon up", line: `Below the horizon · rises ${clock(p.tz, t.rise)}` };
  }
  const full = nextFullMoon(at);
  const when = full ? new Intl.DateTimeFormat("en-GB", { timeZone: p.tz, day: "numeric", month: "short" }).format(full) : "";
  const name = moonName(m.phase);
  return { title: name, line: `${Math.round(m.lit * 100)}% lit${name === "Full moon" || !when ? "" : ` · full moon ${when}`}` };
}
