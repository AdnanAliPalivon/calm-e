/**
 * Sun and moon for a place and date, from Astronomy Engine. Ported from
 * Polivon's engine (src/engines/astronomy.ts) without changes to the maths:
 * events that do not happen on a date (polar day or night, a moonrise that
 * skips a day) are null, never invented. All instants are UTC Dates.
 */
import * as A from "astronomy-engine";
import type { DateKey } from "./types";
import { startOfDayUtc } from "./time";

export interface Place {
  lat: number;
  lon: number;
  /** metres; default 0 */
  elevation?: number;
  tz: string;
}

const obs = (p: Place) => new A.Observer(p.lat, p.lon, p.elevation ?? 0);
const dayBounds = (date: DateKey, tz: string) => {
  const start = startOfDayUtc(date, tz);
  const [y, m, d] = date.split("-").map(Number);
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10) as DateKey;
  return { start, end: startOfDayUtc(next, tz) };
};

function within(t: A.AstroTime | null, start: Date, end: Date): Date | null {
  if (!t) return null;
  return t.date >= start && t.date < end ? t.date : null;
}

function search(fn: (from: Date, limit: number) => A.AstroTime | null, start: Date, end: Date) {
  const span = (end.getTime() - start.getTime()) / 86400000;
  return within(fn(start, span), start, end);
}

export interface SunDay {
  sunrise: Date | null;
  sunset: Date | null;
  solarNoon: Date;
  noonAltitude: number;
  civilDawn: Date | null;
  civilDusk: Date | null;
  astronomicalDawn: Date | null;
  astronomicalDusk: Date | null;
  dayLengthMinutes: number;
  polar: "day" | "night" | null;
}

export function sunDay(date: DateKey, p: Place): SunDay {
  const o = obs(p);
  const { start, end } = dayBounds(date, p.tz);
  const S = A.Body.Sun;
  const sunrise = search((f, l) => A.SearchRiseSet(S, o, +1, f, l), start, end);
  const sunset = search((f, l) => A.SearchRiseSet(S, o, -1, f, l), start, end);
  const noon = A.SearchHourAngle(S, o, 0, start, +1);
  const alt = (a: number, dir: 1 | -1) => search((f, l) => A.SearchAltitude(S, o, dir, f, l, a), start, end);
  let polar: SunDay["polar"] = null;
  let dayLength = 0;
  if (sunrise && sunset && sunset > sunrise) dayLength = (sunset.getTime() - sunrise.getTime()) / 60000;
  else if (sunrise && sunset) dayLength = (end.getTime() - start.getTime() - (sunrise.getTime() - sunset.getTime())) / 60000;
  else if (sunrise) dayLength = (end.getTime() - sunrise.getTime()) / 60000;
  else if (sunset) dayLength = (sunset.getTime() - start.getTime()) / 60000;
  else {
    polar = noon.hor.altitude > 0 ? "day" : "night";
    dayLength = polar === "day" ? (end.getTime() - start.getTime()) / 60000 : 0;
  }
  return {
    sunrise, sunset, solarNoon: noon.time.date, noonAltitude: noon.hor.altitude,
    civilDawn: alt(-6, 1), civilDusk: alt(-6, -1), astronomicalDawn: alt(-18, 1), astronomicalDusk: alt(-18, -1),
    dayLengthMinutes: Math.round(dayLength), polar,
  };
}

/** The moon now: phase angle (0 new, 90 first quarter, 180 full, 270 last quarter) and the lit fraction. */
export function moonNow(at: Date): { phase: number; lit: number } {
  return { phase: A.MoonPhase(at), lit: A.Illumination(A.Body.Moon, at).phase_fraction };
}

/**
 * Where the moon belongs on a 24-hour dial: the clock time at which the sun
 * stands where the moon stands now. From the two hour angles; `now` is the
 * current minute of the local day, where the sun is drawn.
 */
export function moonClock(at: Date, p: Place, now: number): number {
  const o = obs(p);
  let d = A.HourAngle(A.Body.Moon, at, o) - A.HourAngle(A.Body.Sun, at, o);
  if (d > 12) d -= 24;
  if (d <= -12) d += 24;
  return ((Math.round(now + d * 60) % 1440) + 1440) % 1440;
}

/** The sun's altitude above the horizon now, in degrees. */
export function sunAltitude(at: Date, p: Place): number {
  const o = obs(p);
  const eq = A.Equator(A.Body.Sun, at, o, true, true);
  return A.Horizon(at, o, eq.ra, eq.dec, "normal").altitude;
}
