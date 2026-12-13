/**
 * One day's sky as minutes of the local day, for drawing the dial. All times
 * come from the astronomy engine; nothing here estimates a sun time.
 */
import { sunDay, type Place } from "./astronomy";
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
