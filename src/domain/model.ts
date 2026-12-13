/**
 * Calm-e's data: the shape of what is stored on this device, its defaults,
 * and small pure helpers. Nothing here leaves the device.
 */
import { hhmmIn, keyIn } from "@/engines/time";
import type { DateKey } from "@/engines/types";

export type ThemeId = "forest" | "citrine" | "glass";
export const THEMES: { id: ThemeId; name: string; text: string; bg: string; accent: string; plate: string }[] = [
  { id: "forest", name: "Forest", text: "Ivory and deep green. Calm and classic.", bg: "#f3f0e7", accent: "#046b4f", plate: "#e3ebe4" },
  { id: "citrine", name: "Citrine", text: "Warm cream and golden topaz.", bg: "#faf3e1", accent: "#e3a514", plate: "#f5e9c9" },
  { id: "glass", name: "Glass", text: "Frosted panels over soft colour.", bg: "#0c2622", accent: "#f4cf5d", plate: "rgba(255,255,255,0.78)" },
];

export interface Location {
  name: string;
  lat: number;
  lon: number;
  tz: string;
}

export interface Activity {
  id: string;
  name: string;
  /** colour slot, 0–9 */
  k: number;
}

export interface Pomodoro {
  date: DateKey;
  /** minute of the day the session started at */
  at: number;
  act: string;
  /** the planned slot it filled, if it started inside one */
  slot: number | null;
}

export interface Todo { id: string; text: string; done: boolean }
export interface Peak { id: string; name: string; date: DateKey; set: DateKey }
export interface Entry {
  id: string;
  date: DateKey;
  /** ms since epoch */
  at: number;
  kind: "journal" | "note";
  mood: number;
  energy: number;
  type: string;
  text: string;
}

export interface Settings {
  location: Location | null;
  sleepStart: number;
  sleepEnd: number;
  playStart: number;
  playEnd: number;
  theme: ThemeId;
  onboarded: boolean;
  /** how Peaks draws your goals */
  peakView: PeakView;
}

export type PeakView = "range" | "map" | "ascent";
export const PEAK_VIEWS: PeakView[] = ["range", "map", "ascent"];

export interface Data {
  v: 1;
  settings: Settings;
  acts: Activity[];
  /** slot start minute → activity id (your usual day) */
  plan: Record<string, string>;
  /** the plan as it stood on each day, so history can show what was planned */
  planLog: Record<string, Record<string, string>>;
  log: Pomodoro[];
  todos: Todo[];
  peaks: Peak[];
  entries: Entry[];
}

export const DEFAULT_ACTS: Activity[] = [
  { id: "clinic", name: "Clinic", k: 0 },
  { id: "study", name: "Study", k: 1 },
  { id: "guitar", name: "Guitar", k: 2 },
  { id: "reading", name: "Reading", k: 3 },
  { id: "run", name: "Run", k: 4 },
];

export const FOCUS: Activity = { id: "focus", name: "Focus", k: -1 };

export function defaults(): Data {
  return {
    v: 1,
    settings: { location: null, sleepStart: 1350, sleepEnd: 360, playStart: 420, playEnd: 1350, theme: "citrine", onboarded: false, peakView: "range" },
    acts: DEFAULT_ACTS,
    plan: {},
    planLog: {},
    log: [],
    todos: [],
    peaks: [],
    entries: [],
  };
}

/** Deep, readable activity colours for each theme (index 5 is sleep). */
export const DEEP: Record<ThemeId, string[]> = {
  forest: ["#2e9b85", "#8a6cc4", "#d0842a", "#c6a032", "#c76b5f", "#7a84cf"],
  citrine: ["#3f8fc4", "#9a6cc8", "#d98f12", "#c9a227", "#d06a5c", "#7d86d0"],
  glass: ["#25a88f", "#9a6ad8", "#e0901f", "#cfa526", "#d8627a", "#7c86e0"],
};
const EXTRA = ["#3a9d5d", "#2f8fb5", "#d2536f", "#3aa6a0"];
export const SLEEP_K = 5;

export function actColour(theme: ThemeId, k: number): string {
  if (k < 0) return theme === "citrine" ? "#7a5200" : theme === "glass" ? "#0c2622" : "#1f4a3e";
  return k <= 5 ? DEEP[theme][k] : EXTRA[(k - 6 + EXTRA.length * 10) % EXTRA.length];
}

export const span = (a: number, b: number) => (((b - a) % 1440) + 1440) % 1440;
export const hm = (m: number) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
export const duration = (m: number) => `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`;

/** Is minute `m` inside sleep (which may cross midnight)? */
export function asleep(s: Settings, m: number) {
  return span(s.sleepStart, m) < span(s.sleepStart, s.sleepEnd);
}

/**
 * The 25-minute sessions of the play window, every 30 minutes, stopping at
 * bedtime or midnight, whichever comes first.
 */
export function slotStarts(s: Settings): number[] {
  const stop = Math.min(s.playEnd, s.sleepStart > s.playStart ? s.sleepStart : 1440);
  const out: number[] = [];
  for (let m = s.playStart; m + 25 <= stop; m += 30) if (!asleep(s, m) && !asleep(s, m + 24)) out.push(m);
  return out;
}

export function slotAt(s: Settings, m: number): number | null {
  return slotStarts(s).find((x) => m >= x && m < x + 30) ?? null;
}

export const todayIn = (tz: string, d = new Date()) => keyIn(tz, d);
export function minuteIn(tz: string, d = new Date()) {
  const [h, m] = hhmmIn(tz, d).split(":").map(Number);
  return h * 60 + m;
}
export const localTz = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";

export function dayNumber(k: DateKey) {
  const [y, m, d] = k.split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 864e5);
}
export function addDays(k: DateKey, n: number): DateKey {
  return new Date((dayNumber(k) + n) * 864e5).toISOString().slice(0, 10) as DateKey;
}
export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export function niceDate(k: DateKey) {
  const [y, m, d] = k.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const isDateKey = (s: unknown): s is DateKey => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

const num = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? Math.round(v) : d);
const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.slice(0, max) : "");

/** Reads stored data defensively: anything malformed falls back to defaults, field by field. */
export function sanitize(raw: unknown): Data {
  const d = defaults();
  if (!raw || typeof raw !== "object") return d;
  const r = raw as Record<string, any>;
  const s = r.settings ?? {};
  const loc = s.location;
  d.settings = {
    location: loc && typeof loc.lat === "number" && typeof loc.lon === "number" && typeof loc.tz === "string" && Math.abs(loc.lat) <= 90 && Math.abs(loc.lon) <= 180
      ? { name: str(loc.name, 120) || "My location", lat: loc.lat, lon: loc.lon, tz: loc.tz } : null,
    sleepStart: num(s.sleepStart, 0, 1439, d.settings.sleepStart),
    sleepEnd: num(s.sleepEnd, 0, 1439, d.settings.sleepEnd),
    playStart: num(s.playStart, 0, 1410, d.settings.playStart),
    playEnd: num(s.playEnd, 30, 1440, d.settings.playEnd),
    theme: THEMES.some((t) => t.id === s.theme) ? s.theme : "citrine",
    onboarded: s.onboarded === true,
    peakView: PEAK_VIEWS.includes(s.peakView) ? s.peakView : "range",
  };
  if (d.settings.playEnd <= d.settings.playStart) d.settings.playEnd = Math.min(1440, d.settings.playStart + 30);
  if (Array.isArray(r.acts)) {
    const acts = r.acts.filter((a: any) => a && typeof a.id === "string" && a.id !== "focus" && typeof a.name === "string").map((a: any) => ({ id: a.id, name: str(a.name, 40), k: num(a.k, 0, 999, 6) }));
    if (acts.length) d.acts = acts;
  }
  const ids = new Set(d.acts.map((a) => a.id));
  if (r.plan && typeof r.plan === "object") for (const [k, v] of Object.entries(r.plan)) if (/^\d+$/.test(k) && typeof v === "string" && ids.has(v)) d.plan[k] = v;
  if (r.planLog && typeof r.planLog === "object") for (const [day, pl] of Object.entries(r.planLog)) {
    if (!isDateKey(day) || !pl || typeof pl !== "object") continue;
    const clean: Record<string, string> = {};
    for (const [k, v] of Object.entries(pl as Record<string, unknown>)) if (/^\d+$/.test(k) && typeof v === "string" && ids.has(v)) clean[k] = v;
    d.planLog[day] = clean;
  }
  if (Array.isArray(r.log)) d.log = r.log.filter((p: any) => p && isDateKey(p.date) && typeof p.act === "string").map((p: any) => ({ date: p.date, at: num(p.at, 0, 1439, 0), act: p.act, slot: typeof p.slot === "number" ? p.slot : null }));
  if (Array.isArray(r.todos)) d.todos = r.todos.filter((t: any) => t && typeof t.text === "string").map((t: any) => ({ id: str(t.id, 40) || uid(), text: str(t.text, 300), done: t.done === true }));
  if (Array.isArray(r.peaks)) d.peaks = r.peaks.filter((p: any) => p && typeof p.name === "string" && isDateKey(p.date)).map((p: any) => ({ id: str(p.id, 40) || uid(), name: str(p.name, 60), date: p.date, set: isDateKey(p.set) ? p.set : p.date }));
  if (Array.isArray(r.entries)) d.entries = r.entries.filter((e: any) => e && isDateKey(e.date) && typeof e.text === "string").map((e: any) => ({ id: str(e.id, 40) || uid(), date: e.date, at: num(e.at, 0, 1e15, 0), kind: e.kind === "note" ? "note" : "journal", mood: num(e.mood, 0, 5, 0), energy: num(e.energy, 0, 5, 0), type: str(e.type, 30), text: str(e.text, 20000) }));
  return d;
}

/** The plan for a day: the snapshot kept for that day, or today's plan for today and later. */
export function planFor(d: Pick<Data, "plan" | "planLog">, day: DateKey, today: DateKey): Record<string, string> {
  if (d.planLog[day]) return d.planLog[day];
  return day >= today ? d.plan : {};
}

/** Planned beads and which of them were done, for one day. */
export function beadsOn(d: Pick<Data, "plan" | "planLog" | "log" | "settings">, day: DateKey, today: DateKey) {
  const plan = planFor(d, day, today);
  const done = new Set(d.log.filter((p) => p.date === day && p.slot != null).map((p) => p.slot));
  return Object.entries(plan).map(([m, act]) => ({ m: Number(m), act, done: done.has(Number(m)) })).sort((a, b) => a.m - b.m);
}

/** Mark a planned bead done (or not) by hand, without running the timer. */
export function setBeadDone(d: Data, day: DateKey, m: number, act: string, done: boolean): Data {
  const log = d.log.filter((p) => !(p.date === day && p.slot === m));
  if (done) log.push({ date: day, at: m, act, slot: m });
  return { ...d, log };
}
