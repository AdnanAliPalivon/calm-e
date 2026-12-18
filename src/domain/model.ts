import { WORDS, type Lang, type WordKey } from "./words";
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
export interface Peak {
  id: string;
  name: string;
  date: DateKey;
  set: DateKey;
  /** days you said you worked toward it */
  days: DateKey[];
  /** an activity whose finished beads count as a day of work toward it */
  act: string | null;
}
export interface Entry {
  id: string;
  date: DateKey;
  /** ms since epoch */
  at: number;
  kind: "journal" | "note";
  mood: number;
  energy: number;
  type: string;
  /** an optional heading for the page */
  title: string;
  text: string;
}

/** A gap in a band, from and to as minutes of the day. */
export interface Gap { from: number; to: number }
export interface Breaks { sleep: Gap[]; work: Gap[] }

export interface Settings {
  /** what Calm-e calls you */
  name: string;
  location: Location | null;
  sleepStart: number;
  sleepEnd: number;
  /** when work begins: wake-up, or later with free time between */
  workStart: number;
  /** when work ends and the evening's free time begins */
  playStart: number;
  playEnd: number;
  /** gaps cut into the sleep band (awake) and the work band (free, with beads) */
  breaks: Breaks;
  theme: ThemeId;
  onboarded: boolean;
  /** how Peaks draws your goals */
  peakView: PeakView;
  /** beads in work hours too, not only in play */
  workBeads: boolean;
  /** sunrise, sunset, sun and moon breathe with light */
  glow: boolean;
  /** draw the moon's real phase at night */
  moonPhase: boolean;
  /** "en", or "wbl" for Wakhi */
  lang: Lang;
  /** greet in your own words instead of by the time of day */
  greetOwn: boolean;
  /** your own greeting words; when empty, greets by the time of day */
  greet: string;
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
  /** beads you marked as missed, by day */
  missed: Record<string, number[]>;
  todos: Todo[];
  peaks: Peak[];
  entries: Entry[];
  /** your Wakhi words for the app's labels */
  words: Partial<Record<WordKey, string>>;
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
    settings: { name: "", location: null, sleepStart: 1350, sleepEnd: 360, workStart: 360, playStart: 1050, playEnd: 1350, breaks: { sleep: [], work: [] }, theme: "citrine", onboarded: false, peakView: "range", workBeads: false, glow: true, moonPhase: true, lang: "en", greetOwn: false, greet: "" },
    acts: DEFAULT_ACTS,
    plan: {},
    planLog: {},
    log: [],
    missed: {},
    todos: [],
    peaks: [],
    entries: [],
    words: {},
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
/** Colours for the three parts of the day. */
export const PART: Record<ThemeId, { sleep: string; work: string; play: string }> = {
  forest: { sleep: DEEP.forest[5], work: "#8fa39a", play: DEEP.forest[0] },
  citrine: { sleep: DEEP.citrine[5], work: "#b5a283", play: DEEP.citrine[0] },
  glass: { sleep: DEEP.glass[5], work: "#8fb0aa", play: DEEP.glass[0] },
};

export function actColour(theme: ThemeId, k: number): string {
  if (k < 0) return theme === "citrine" ? "#7a5200" : theme === "glass" ? "#0c2622" : "#1f4a3e";
  return k <= 5 ? DEEP[theme][k] : EXTRA[(k - 6 + EXTRA.length * 10) % EXTRA.length];
}

export const span = (a: number, b: number) => (((b - a) % 1440) + 1440) % 1440;
export const hm = (m: number) => {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${String(Math.floor(x / 60)).padStart(2, "0")}:${String(x % 60).padStart(2, "0")}`;
};
export const duration = (m: number) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`);

/** Is minute `m` inside sleep (which may cross midnight)? */
export function asleep(s: Settings, m: number) {
  return span(s.sleepStart, m) < span(s.sleepStart, s.sleepEnd);
}

/** 25-minute sessions every 30 minutes from `a`, for as long as they fit before `b` (may cross midnight). */
export function windowSlots(a: number, b: number): number[] {
  const out: number[] = [];
  for (let off = 0; off + 25 <= span(a, b); off += 30) out.push((a + off) % 1440);
  return out;
}

/**
 * The day goes round in four parts that always make 24 hours: sleep (bed → wake), free time after waking
 * (wake → work, often none), work (→ playStart) and free time in the evening (→ bed). Free time is play, with beads.
 */
export type DayEdges = Pick<Settings, "sleepStart" | "sleepEnd" | "workStart" | "playStart" | "playEnd" | "breaks">;
export const sleepLen = (s: DayEdges) => span(s.sleepStart, s.sleepEnd);
export const workLen = (s: DayEdges) => span(s.workStart, s.playStart);
/** Free time after waking, before work. */
export const morningLen = (s: DayEdges) => span(s.sleepEnd, s.workStart);
/** All the free time: after waking and in the evening. */
export const playLen = (s: DayEdges) => morningLen(s) + span(s.playStart, s.sleepStart);
export const MIN_SLEEP = 180, MIN_PLAY = 30;
const snap = (m: number) => Math.round(m / 15) * 15;
const MAX_SLEEP = 14 * 60;
/** Signed shortest way round the clock from a to b, in minutes (-720, 720]. */
const turnDiff = (a: number, b: number) => { const d = span(a, b); return d > 720 ? d - 1440 : d; };

/** Move bedtime, wake-up or the end of work to a time of day; free time gives or takes the difference. */
export function moveBoundary(s: Settings, which: "bed" | "wake" | "play", clock: number): Settings {
  const [part, grip, from] = which === "bed" ? ["sleep", "start", s.sleepStart] as const : which === "wake" ? ["sleep", "end", s.sleepEnd] as const : ["work", "end", s.playStart] as const;
  return dragBand(s, part, grip, turnDiff(from, wrap(snap(clock))));
}

/** Move the whole day by d minutes: every time and every break. */
function shiftDay<T extends DayEdges>(s: T, d: number): T {
  const g = (x: Gap) => ({ from: wrap(x.from + d), to: wrap(x.to + d) });
  const bed = wrap(s.sleepStart + d);
  return { ...s, sleepStart: bed, playEnd: bed, sleepEnd: wrap(s.sleepEnd + d), workStart: wrap(s.workStart + d), playStart: wrap(s.playStart + d), breaks: { sleep: s.breaks.sleep.map(g), work: s.breaks.work.map(g) } };
}

/** Move wake-up; the whole day moves with it and keeps its lengths. */
export function setWake(s: Settings, clock: number): Settings {
  return shiftDay(s, snap(clock) - s.sleepEnd);
}

/**
 * Change one length and keep the day at 24 hours, from wake-up. Sleep takes from the evening's
 * free time first, then from work; work and free time trade with each other. The free time after
 * waking stays unless there's no room for it. Sleep stays 3–14 hours, free time at least 30 minutes.
 */
export function setLength(s: Settings, part: "sleep" | "work" | "play", len: number): Settings {
  const v = snap(len);
  let sleep = sleepLen(s), work = workLen(s), morning = morningLen(s);
  if (part === "sleep") sleep = Math.max(MIN_SLEEP, Math.min(MAX_SLEEP, v));
  else if (part === "work") work = Math.max(0, v);
  else work = 1440 - sleep - Math.max(MIN_PLAY, Math.min(1440 - sleep, v));
  work = Math.max(0, Math.min(work, 1440 - sleep - MIN_PLAY));
  morning = Math.min(morning, 1440 - sleep - work);
  const w = s.sleepEnd, bed = wrap(w - sleep), ws = wrap(w + morning);
  return fitBreaks({ ...s, sleepStart: bed, playEnd: bed, workStart: ws, playStart: wrap(ws + work) });
}

/**
 * Drag the sleep or work band on the dial by `delta` minutes (from where the drag began):
 * by one end to stretch or shrink it, or whole to move it. A band only grows into free time,
 * never over the other band, and what it gives up becomes free time with beads. The drag stops
 * where sleep would leave 3–14 hours, free time under 30 minutes or work below none.
 */
export function dragBand<T extends DayEdges>(s: T, part: "sleep" | "work", grip: "start" | "end" | "move", delta: number): T {
  const sleep = sleepLen(s), work = workLen(s), am = morningLen(s), pm = span(s.playStart, s.sleepStart);
  const spare = am + pm - MIN_PLAY; // free time a band may still take
  const shrinkSleep = netLen(s, "sleep") - MIN_SLEEP, growSleep = MAX_SLEEP - sleep;
  // [earliest, latest] for each grip, and which of bed, wake, work start and work end it moves
  const [lo, hi, bed, wake, ws, we] =
    part === "sleep" && grip === "start" ? [-Math.min(pm, spare, growSleep), shrinkSleep, 1, 0, 0, 0]
    : part === "sleep" && grip === "end" ? [-shrinkSleep, Math.min(am, spare, growSleep), 0, 1, 0, 0]
    : part === "sleep" ? [-pm, am, 1, 1, 0, 0]
    : grip === "start" ? [-Math.min(am, spare), work, 0, 0, 1, 0]
    : grip === "end" ? [-work, Math.min(pm, spare), 0, 0, 0, 1]
    : [-am, pm, 0, 0, 1, 1];
  const d = Math.max(Math.min(0, lo), Math.min(Math.max(0, hi), snap(delta)));
  const at = (m: number, on: number) => (((m + on * d) % 1440) + 1440) % 1440;
  const sleepStart = at(s.sleepStart, bed);
  // a band moved whole takes its breaks along
  const ride = (gs: Gap[], on: boolean) => (on ? gs.map((g) => ({ from: at(g.from, 1), to: at(g.to, 1) })) : gs);
  const breaks = { sleep: ride(s.breaks.sleep, grip === "move" && part === "sleep"), work: ride(s.breaks.work, grip === "move" && part === "work") };
  return fitBreaks({ ...s, sleepStart, sleepEnd: at(s.sleepEnd, wake), workStart: at(s.workStart, ws), playStart: at(s.playStart, we), playEnd: sleepStart, breaks });
}

/* ---- Breaks: gaps cut into a band. Each keeps at least 15 minutes of band on both sides. ---- */

const EDGE = 15;
const wrap = (m: number) => ((m % 1440) + 1440) % 1440;
export type Part = "sleep" | "work";
export const bandOf = (s: DayEdges, part: Part): [number, number] => (part === "sleep" ? [s.sleepStart, s.sleepEnd] : [s.workStart, s.playStart]);
/** A band's breaks as [start, end] minutes from the band's start (a break just before it counts as negative). */
function offsets(s: DayEdges, part: Part): [number, number][] {
  const [a, b] = bandOf(s, part), len = span(a, b);
  return s.breaks[part].map((g) => { let o = span(a, g.from); if (o >= len) o -= 1440; return [o, o + span(g.from, g.to)]; });
}
const withOffsets = <T extends DayEdges>(s: T, part: Part, offs: [number, number][]): T => {
  const a = bandOf(s, part)[0];
  return fitBreaks({ ...s, breaks: { ...s.breaks, [part]: offs.map(([x, y]) => ({ from: wrap(a + x), to: wrap(a + y) })) } });
};
const widths = (offs: [number, number][]) => offs.reduce((t, [x, y]) => t + y - x, 0);

/** Time in a band that isn't a break: the sleep you get, or the work you do. */
export const netLen = (s: DayEdges, part: Part) => span(...bandOf(s, part)) - widths(offsets(s, part));

/** Trim breaks to fit their band, join ones too close, drop ones too small; sleep keeps 3 hours. */
export function fitBreaks<T extends DayEdges>(s: T): T {
  const out: Breaks = { sleep: [], work: [] };
  for (const part of ["sleep", "work"] as const) {
    const [a, b] = bandOf(s, part), len = span(a, b);
    const offs = offsets(s, part).map(([x, y]): [number, number] => [Math.max(x, EDGE), Math.min(y, len - EDGE)])
      .filter(([x, y]) => y - x >= EDGE).sort((p, q) => p[0] - q[0]);
    const keep: [number, number][] = [];
    for (const g of offs) { const last = keep[keep.length - 1]; if (last && g[0] - last[1] < EDGE) last[1] = Math.max(last[1], g[1]); else keep.push([...g]); }
    if (part === "sleep") while (keep.length && len - widths(keep) < MIN_SLEEP) keep.pop();
    out[part] = keep.map(([x, y]) => ({ from: wrap(a + x), to: wrap(a + y) }));
  }
  return { ...s, breaks: out };
}

/** Cut a band where you tap: an hour's break (less if the piece is short), or nothing if there's no room. */
export function cutBand<T extends DayEdges>(s: T, part: Part, at: number): T {
  const [a, b] = bandOf(s, part), len = span(a, b), o = span(a, wrap(at));
  if (o >= len) return s;
  const offs = offsets(s, part);
  if (offs.some(([x, y]) => o >= x && o < y)) return s;
  const p0 = Math.max(0, ...offs.filter(([, y]) => y <= o).map(([, y]) => y));
  const p1 = Math.min(len, ...offs.filter(([x]) => x > o).map(([x]) => x));
  const lo = p0 + EDGE, hi = p1 - EDGE;
  let w = Math.min(60, hi - lo);
  if (part === "sleep") w = Math.min(w, len - widths(offs) - MIN_SLEEP);
  w = Math.floor(w / EDGE) * EDGE;
  if (w < EDGE) return s;
  const x = Math.max(lo, Math.min(hi - w, snap(a + o - w / 2) - a));
  return withOffsets(s, part, [...offs, [x, x + w]]);
}

/** Drag break i by an end or by its middle. Closed all the way, it's gone and the band is whole there again. */
export function dragBreak<T extends DayEdges>(s: T, part: Part, i: number, grip: "start" | "end" | "move", delta: number): T {
  const offs = offsets(s, part), g = offs[i];
  if (!g) return s;
  const len = span(...bandOf(s, part)), [x, y] = g, d = snap(delta);
  const lo = (i ? offs[i - 1][1] : 0) + EDGE, hi = (i < offs.length - 1 ? offs[i + 1][0] : len) - EDGE;
  const spare = part === "sleep" ? len - widths(offs) - MIN_SLEEP : Infinity; // how much wider it may get
  let nx = x, ny = y;
  if (grip === "start") nx = Math.max(lo, x - spare, Math.min(y, x + d));
  else if (grip === "end") ny = Math.min(hi, y + spare, Math.max(x, y + d));
  else { const dd = Math.max(lo - x, Math.min(hi - y, d)); nx = x + dd; ny = y + dd; }
  const next = offs.slice();
  if (ny - nx < EDGE) next.splice(i, 1); else next[i] = [nx, ny];
  return withOffsets(s, part, next);
}

/** Close break i: the band is whole there again. */
export const joinBreak = <T extends DayEdges>(s: T, part: Part, i: number): T => withOffsets(s, part, offsets(s, part).filter((_, k) => k !== i));

/** Beads in free time: after waking, before work, and in the evening. */
export const playSlots = (s: Settings) => [...windowSlots(s.sleepEnd, s.workStart), ...windowSlots(s.playStart, s.sleepStart)];
/** Beads in work time: all of it when work beads are on, otherwise just the breaks cut into it. */
export const workSlots = (s: Settings) => (s.workBeads ? windowSlots(s.workStart, s.playStart) : s.breaks.work.flatMap((g) => windowSlots(g.from, g.to)));
/** Every bead on the ring, in the order of the day from wake-up: work (or its breaks), then play. */
export function slotStarts(s: Settings): number[] {
  return [...workSlots(s), ...playSlots(s)].sort((a, b) => span(s.sleepEnd, a) - span(s.sleepEnd, b));
}

export function slotAt(s: Settings, m: number): number | null {
  return slotStarts(s).find((x) => span(x, m) < 30) ?? null;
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
    name: str(s.name, 40).trim(),
    lang: s.lang === "wbl" ? "wbl" : "en",
    greet: str(s.greet, 40).trim(),
    greetOwn: s.greetOwn === true || (s.greetOwn === undefined && !!str(s.greet, 40).trim()),
    location: loc && typeof loc.lat === "number" && typeof loc.lon === "number" && typeof loc.tz === "string" && Math.abs(loc.lat) <= 90 && Math.abs(loc.lon) <= 180
      ? { name: str(loc.name, 120) || "My location", lat: loc.lat, lon: loc.lon, tz: loc.tz } : null,
    sleepStart: num(s.sleepStart, 0, 1439, d.settings.sleepStart),
    sleepEnd: num(s.sleepEnd, 0, 1439, d.settings.sleepEnd),
    workStart: -1,
    playStart: num(s.playStart, 0, 1410, d.settings.playStart),
    playEnd: num(s.playEnd, 30, 1440, d.settings.playEnd),
    breaks: { sleep: [], work: [] },
    theme: THEMES.some((t) => t.id === s.theme) ? s.theme : "citrine",
    onboarded: s.onboarded === true,
    peakView: PEAK_VIEWS.includes(s.peakView) ? s.peakView : "range",
    workBeads: s.workBeads === true,
    glow: s.glow !== false,
    moonPhase: s.moonPhase !== false,
  };
  { // keep the three parts of the day in order and adding up to 24 hours
    const st = d.settings;
    if (span(st.sleepStart, st.sleepEnd) < MIN_SLEEP) st.sleepEnd = (st.sleepStart + MIN_SLEEP) % 1440;
    if (span(st.sleepEnd, st.playStart) > span(st.sleepEnd, st.sleepStart) - MIN_PLAY) st.playStart = (st.sleepStart - MIN_PLAY + 1440) % 1440;
    st.playEnd = st.sleepStart;
    // work starts at wake-up unless a saved start sits between wake-up and the end of work
    const ws = num(s.workStart, 0, 1439, -1);
    st.workStart = ws >= 0 && span(st.sleepEnd, ws) <= span(st.sleepEnd, st.playStart) ? ws : st.sleepEnd;
    const gaps = (v: unknown): Gap[] => (Array.isArray(v) ? v : []).filter((g): g is Gap =>
      !!g && [g.from, g.to].every((m) => Number.isInteger(m) && m >= 0 && m < 1440)).slice(0, 24).map((g) => ({ from: g.from, to: g.to }));
    d.settings = fitBreaks({ ...st, breaks: { sleep: gaps(s.breaks?.sleep), work: gaps(s.breaks?.work) } });
  }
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
  if (r.missed && typeof r.missed === "object") for (const [day, list] of Object.entries(r.missed)) if (isDateKey(day) && Array.isArray(list)) d.missed[day] = list.filter((x) => typeof x === "number" && x >= 0 && x < 1440);
  if (Array.isArray(r.todos)) d.todos = r.todos.filter((t: any) => t && typeof t.text === "string").map((t: any) => ({ id: str(t.id, 40) || uid(), text: str(t.text, 300), done: t.done === true }));
  if (Array.isArray(r.peaks)) d.peaks = r.peaks.filter((p: any) => p && typeof p.name === "string" && isDateKey(p.date)).map((p: any) => ({ id: str(p.id, 40) || uid(), name: str(p.name, 60), date: p.date, set: isDateKey(p.set) ? p.set : p.date, days: Array.isArray(p.days) ? p.days.filter(isDateKey) : [], act: typeof p.act === "string" && ids.has(p.act) ? p.act : null }));
  if (Array.isArray(r.entries)) d.entries = r.entries.filter((e: any) => e && isDateKey(e.date) && typeof e.text === "string").map((e: any) => ({ id: str(e.id, 40) || uid(), date: e.date, at: num(e.at, 0, 1e15, 0), kind: e.kind === "note" ? "note" : "journal", mood: num(e.mood, 0, 5, 0), energy: num(e.energy, 0, 5, 0), type: str(e.type, 30), title: str(e.title, 120), text: str(e.text, 20000) }));
  if (r.words && typeof r.words === "object") for (const [k, v] of Object.entries(r.words)) if (k in WORDS && typeof v === "string" && v.trim()) d.words[k as WordKey] = v.trim().slice(0, 60);
  return d;
}

/** The plan for a day: the snapshot kept for that day, or today's plan for today and later. */
export function planFor(d: Pick<Data, "plan" | "planLog">, day: DateKey, today: DateKey): Record<string, string> {
  if (d.planLog[day]) return d.planLog[day];
  return day >= today ? d.plan : {};
}

export type BeadState = "done" | "missed" | null;

/** Planned beads for one day, each done, missed or not yet marked. */
export function beadsOn(d: Pick<Data, "plan" | "planLog" | "log" | "missed" | "settings">, day: DateKey, today: DateKey) {
  const plan = planFor(d, day, today);
  const done = new Set(d.log.filter((p) => p.date === day && p.slot != null).map((p) => p.slot));
  const missed = new Set(d.missed[day] ?? []);
  return Object.entries(plan).map(([m, act]) => {
    const n = Number(m);
    return { m: n, act, state: (done.has(n) ? "done" : missed.has(n) ? "missed" : null) as BeadState };
  }).sort((a, b) => span(d.settings.sleepEnd, a.m) - span(d.settings.sleepEnd, b.m));
}

/** Mark a planned bead done, missed, or clear it, without running the timer. */
export function setBead(d: Data, day: DateKey, m: number, act: string, state: BeadState): Data {
  const log = d.log.filter((p) => !(p.date === day && p.slot === m));
  if (state === "done") log.push({ date: day, at: m, act, slot: m });
  const list = (d.missed[day] ?? []).filter((x) => x !== m);
  if (state === "missed") list.push(m);
  return { ...d, log, missed: { ...d.missed, [day]: list } };
}

/** Days you worked toward a peak: the ones you ticked, and any day a bead of its activity got done. */
export function workedDays(d: Pick<Data, "log">, p: Peak): Set<string> {
  const out = new Set<string>(p.days);
  if (p.act) for (const x of d.log) if (x.act === p.act && x.date >= p.set) out.add(x.date);
  return out;
}

/** Greeting by the hour. */
export function greeting(hour: number, name: string, custom = "", t: (k: WordKey) => string = (k) => WORDS[k]) {
  const g = custom.trim() || t(hour < 5 ? "night" : hour < 12 ? "morning" : hour < 17 ? "afternoon" : "evening");
  return name ? `${g}, ${name}` : g;
}

/**
 * "I worked on this peak today." A peak linked to an activity marks the first
 * open bead of that activity done (or logs a session when none is planned), so
 * the dial and history show it too. A peak with no activity is ticked, or unticked.
 */
export function workOnPeak(d: Data, id: string, today: DateKey, now: number): Data {
  const p = d.peaks.find((x) => x.id === id);
  if (!p) return d;
  if (!p.act) {
    const days = p.days.includes(today) ? p.days.filter((k) => k !== today) : [...p.days, today];
    return { ...d, peaks: d.peaks.map((x) => (x.id === id ? { ...x, days } : x)) };
  }
  if (d.log.some((x) => x.act === p.act && x.date === today)) return d;
  const open = beadsOn(d, today, today).find((b) => b.act === p.act && b.state == null);
  if (open) return setBead(d, today, open.m, p.act, "done");
  return { ...d, log: [...d.log, { date: today, at: now, act: p.act, slot: null }] };
}
