/**
 * The Calm-e dial (locked design, 13 Dec 2026): the sky painted from the
 * engine's sun times in the middle, what you did as the inner ring, your plan
 * as beads on the outer ring, and a 25-minute stopwatch at the heart.
 * Midnight at the bottom, noon at the top, as in Polivon.
 */
import { haptic } from "./haptic";
import type { MouseEvent } from "react";
import { moonName, type TipKind } from "@/engines/sky";
import { memo, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { DaySky } from "@/engines/sky";
import { sunUp } from "@/engines/sky";
import { bandOf, cutBand, dragBand, dragBreak, duration, hm, joinBreak, netLen, span, type Breaks, type DayEdges, type ThemeId } from "@/domain/model";

export type SkyPart = "day" | "civil" | "astro" | "night" | "sun" | "plan" | "done" | "now" | "pomo" | "sleep";

export interface DialSlot {
  m: number;
  name: string;
  colour: string | null;
  state: "done" | "missed" | null;
}

export interface DialProps {
  theme: ThemeId;
  sky: DaySky | null;
  now: number;
  sleepStart: number;
  sleepEnd: number;
  sleepColour: string;
  /** work hours, drawn as a band when they have no beads */
  work: { from: number; to: number; colour: string; band: boolean } | null;
  /** sunrise, sunset, sun and moon breathe with light */
  glow: boolean;
  /** the moon, when it can be seen: its phase, how much is lit, and its place on the dial (minute of the day) */
  moon: { phase: number; lit: number; m: number } | null;
  /** the sun's altitude now, from the engine (degrees) */
  sunAlt: number | null;
  slots: DialSlot[];
  sel: number | null;
  focus: { at: number; colour: string }[];
  timer: { left: number; total: number; running: boolean; name: string; colour: string };
  onPick: (m: number) => void;
  onToggle: () => void;
  /** The words for a tapped sky mark (sun, moon, star, sunrise, sunset). Leave out for a dial without bubbles. */
  tip?: (kind: TipKind) => { title: string; line: string };
  /** Press and hold a bead. */
  onLong?: (m: number) => void;
  /** Gaps cut into the sleep and work bands. */
  breaks?: Breaks;
  /** Hold the sleep or work band to adjust it right on the dial. Leave out for a dial that only shows the day. */
  onDay?: (next: DayEdges) => void;
  /** Told when a band starts or stops being adjusted. */
  onEdit?: (part: Band | null) => void;
}

export type Band = "sleep" | "work";
type Grip = "start" | "end" | "move";

/** Signed shortest way round the clock from a to b, in minutes (-720, 720]. */
const turnDiff = (a: number, b: number) => { const d = span(a, b); return d > 720 ? d - 1440 : d; };

/** What a press on a lifted band takes hold of: one of its ends, a break's edge, the band's middle or a break's middle. */
export type Target = { kind: "band"; grip: Grip } | { kind: "break"; i: number; grip: Grip };

/**
 * Find the target under minute m on a band from..to with breaks (absolute minutes, in order).
 * Near a boundary (within 30 minutes, less on a short piece so its middle stays reachable) you get that edge.
 */
export function targetAt(from: number, to: number, breaks: { from: number; to: number }[], m: number): Target | null {
  const len = span(from, to), o = span(from, m);
  if (o >= len) {
    const dS = span(m, from), dE = span(to, m);
    if (Math.min(dS, dE) > 30) return null;
    return { kind: "band", grip: dS <= dE ? "start" : "end" };
  }
  // the band as pieces and breaks along it; edges[k] is what sits at boundary k
  const gaps = breaks.map((g) => [span(from, g.from), span(from, g.from) + span(g.from, g.to)] as const);
  const segs: { x: number; y: number; gap: number | null }[] = [];
  let cur = 0;
  gaps.forEach(([x, y], i) => { segs.push({ x: cur, y: x, gap: null }, { x, y, gap: i }); cur = y; });
  segs.push({ x: cur, y: len, gap: null });
  const seg = segs.find((g) => o >= g.x && o < g.y) ?? segs[segs.length - 1];
  const zone = Math.min(30, (seg.y - seg.x) / 3);
  const edgeAt = (x: number): Target => {
    if (x === 0) return { kind: "band", grip: "start" };
    if (x === len) return { kind: "band", grip: "end" };
    const i = gaps.findIndex(([gx, gy]) => gx === x || gy === x);
    return { kind: "break", i, grip: gaps[i][0] === x ? "start" : "end" };
  };
  if (o - seg.x <= zone) return edgeAt(seg.x);
  if (seg.y - o <= zone) return edgeAt(seg.y);
  return seg.gap == null ? { kind: "band", grip: "move" } : { kind: "break", i: seg.gap, grip: "move" };
}

const sameDay = (a: DayEdges, b: DayEdges) => a.sleepStart === b.sleepStart && a.sleepEnd === b.sleepEnd && a.workStart === b.workStart && a.playStart === b.playStart && JSON.stringify(a.breaks) === JSON.stringify(b.breaks);
const NO_BREAKS: Breaks = { sleep: [], work: [] };

/** A four-point star at (x, y): long arms r, waist w. */
export const starPath = (x: number, y: number, r: number, w: number) =>
  `M${x} ${y - r}Q${x + w} ${y - w} ${x + r} ${y}Q${x + w} ${y + w} ${x} ${y + r}Q${x - w} ${y + w} ${x - r} ${y}Q${x - w} ${y - w} ${x} ${y - r}Z`;

/** The moon's lit part as a path, for a disc of radius r at (x, y). Phase 0 new, 180 full; waxing lit on the right. */
export function moonPath(x: number, y: number, r: number, phase: number) {
  const p = ((phase % 360) + 360) % 360, waxing = p < 180;
  const k = Math.cos((p * Math.PI) / 180), rx = Math.abs(k) * r;
  const top = `${r2(x)} ${r2(y - r)}`, bot = `${r2(x)} ${r2(y + r)}`;
  const limb = waxing ? 1 : 0;
  const gibbous = k < 0;
  const term = waxing ? (gibbous ? 1 : 0) : (gibbous ? 0 : 1);
  return `M${top} A${r} ${r} 0 0 ${limb} ${bot} A${r2(rx)} ${r} 0 0 ${term} ${top}Z`;
}

const C = 180, TAU = Math.PI * 2;
const r2 = (v: number) => Math.round(v * 100) / 100;
const turnOf = (min: number) => (((min / 1440 + 0.5) % 1) + 1) % 1;
const polar = (r: number, t: number) => ({ x: r2(C + r * Math.sin(t * TAU)), y: r2(C - r * Math.cos(t * TAU)) });
const P = (min: number, r: number) => polar(r, turnOf(min));
const arcT = (r: number, t1: number, t2: number) => {
  const a = polar(r, t1), b = polar(r, t2);
  return `M${a.x} ${a.y} A${r} ${r} 0 ${t2 - t1 > 0.5 ? 1 : 0} 1 ${b.x} ${b.y}`;
};
const arc = (r: number, m1: number, m2: number) => {
  const t1 = turnOf(m1);
  return arcT(r, t1, t1 + Math.min(1439.5, Math.max(1, span(m1, m2))) / 1440);
};
const sectorT = (r: number, t1: number, t2: number) => {
  const a = polar(r, t1), b = polar(r, t2);
  return `M${C} ${C} L${a.x} ${a.y} A${r} ${r} 0 ${t2 - t1 > 0.5 ? 1 : 0} 1 ${b.x} ${b.y}Z`;
};

const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const NIGHT = "#07150f";

/** Sky colours eased between the engine's sun events; nothing is placed where the engine found no event. */
export function skyPainter(sky: DaySky | null): (m: number) => { c: string; l: number } {
  const flat = (h: string) => {
    const c = hex(h);
    return () => ({ c: h, l: (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 });
  };
  if (!sky) return flat("#c9d2cc");
  const pts: [number, string][] = [];
  const add = (m: number | null, c: string) => { if (m != null) pts.push([((m % 1440) + 1440) % 1440, c]); };
  const { sunrise: sr, sunset: ss } = sky;
  add(sky.astroDawn, "#0b1e1b");
  add(sky.civilDawn, "#2b4a52");
  if (sr != null) { add(sr - 10, "#c7836a"); add(sr + 20, "#efc07c"); }
  if (sr != null && ss != null) {
    const len = span(sr, ss);
    if (len > 200) { add(sr + 90, "#f3e6c4"); add(ss - 90, "#f3e6c4"); }
    add(sr + len / 2, "#f7eed4");
    if (sky.astroDusk != null && sky.astroDawn != null) add(ss + span(ss, sr) / 2, NIGHT);
  }
  if (ss != null) { add(ss - 20, "#efb06c"); add(ss + 10, "#c9745f"); }
  add(sky.civilDusk, "#4a3f5c");
  add(sky.astroDusk, "#0f2423");
  if (!pts.length) return flat(sky.polar === "day" ? "#f3e6c4" : "#0b1e1b");
  pts.sort((a, b) => a[0] - b[0]);
  return (m: number) => {
    m = ((m % 1440) + 1440) % 1440;
    let i = pts.length - 1;
    for (let j = 0; j < pts.length; j++) if (pts[j][0] <= m) i = j;
    const [m0, c0] = pts[i], [m1raw, c1] = pts[(i + 1) % pts.length];
    const segLen = span(m0, m1raw) || 1440, t = span(m0, m) / segLen;
    const a = hex(c0), b = hex(c1), c = a.map((v, k) => Math.round(v + (b[k] - v) * Math.min(1, t)));
    return { c: `rgb(${c[0]},${c[1]},${c[2]})`, l: (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255 };
  };
}

/** Which part of the sky a minute belongs to, from the engine's events. */
export function skyPartAt(sky: DaySky | null, m: number): SkyPart {
  if (!sky) return "night";
  if (sunUp(sky, m)) return "day";
  const inside = (a: number | null, b: number | null) => a != null && b != null && span(a, m) < span(a, b);
  if (inside(sky.civilDawn, sky.sunrise) || inside(sky.sunset, sky.civilDusk)) return "civil";
  if (inside(sky.astroDawn, sky.civilDawn) || inside(sky.civilDusk, sky.astroDusk)) return "astro";
  if (sky.astroDawn == null && sky.astroDusk == null && sky.polar !== "night" && sky.civilDusk != null) return "astro";
  return "night";
}

const MISSED = "#d0644f";

const FACE: Record<ThemeId, [string, string, string]> = {
  forest: ["#f2f7f3", "#1f4a3e", "#e6eee7"],
  citrine: ["#fffdf7", "#7a5200", "#f8eed4"],
  glass: ["#f4f8f7", "#0c2622", "#eef3f1"],
};

/** Ring where a finger or the mouse reaches the beads (in dial units). */
const RING_IN = 146, RING_OUT = 196;
/** How far, in minutes, the magnifier reaches either side of the finger. */
const REACH = 80;
const circDist = (a: number, b: number) => { const d = Math.abs(a - b) % 1440; return Math.min(d, 1440 - d); };

/** Bead nearest a minute, if one is within reach. */
export function nearestSlot(slots: { m: number }[], minute: number, within = 30): number | null {
  let best: number | null = null, bd = Infinity;
  for (const s of slots) { const d = circDist(s.m + 12.5, minute); if (d < bd) { bd = d; best = s.m; } }
  return bd <= within ? best : null;
}

/** Magnification for a bead at distance d (minutes) from the finger: 0 far away, 1 under it. */
export const lens = (d: number) => { const t = Math.max(0, 1 - d / REACH); return t * t * (3 - 2 * t); };

function DialImpl(p: DialProps) {
  const svg = useRef<SVGSVGElement>(null);
  const [probe, setProbe] = useState<number | null>(null);
  const pressed = useRef<{ id: number; moved: boolean; x: number; y: number } | null>(null);
  const holdT = useRef<number | undefined>(undefined);
  // Adjusting a band: which one, the day as it is being dragged, and the grip under the finger.
  const [edit, setEditState] = useState<Band | null>(null);
  const [draft, setDraft] = useState<DayEdges | null>(null);
  const grip = useRef<{ id: number; part: Band; t: Target; base: DayEdges; at: number; last: number; total: number; x: number; y: number; tap: boolean } | null>(null);
  const swallow = useRef(false);
  // The bands draw themselves in once, when the dial first shows; not again after each edit.
  const intro = useRef(true);
  useEffect(() => { const t = window.setTimeout(() => { intro.current = false; }, 1200); return () => window.clearTimeout(t); }, []);
  const onEditRef = useRef(p.onEdit);
  onEditRef.current = p.onEdit;
  const setEdit = (b: Band | null) => { setEditState(b); onEditRef.current?.(b); };
  const edges: DayEdges = { sleepStart: p.sleepStart, sleepEnd: p.sleepEnd, workStart: p.work?.from ?? p.sleepEnd, playStart: p.work?.to ?? p.sleepStart, playEnd: p.sleepStart, breaks: p.breaks ?? NO_BREAKS };
  const day = draft ?? edges;
  const bandSpan = (b: Band): [number, number] => (b === "sleep" ? [day.sleepStart, day.sleepEnd] : [day.workStart, day.playStart]);
  const bandAt = (m: number): Band | null => {
    if (!p.onDay) return null;
    if (span(day.sleepStart, m) < span(day.sleepStart, day.sleepEnd)) return "sleep";
    if (p.work && span(day.workStart, m) < span(day.workStart, day.playStart)) return "work";
    return null;
  };
  // Leave adjusting when the finger lands anywhere off the dial, or Escape.
  useEffect(() => {
    if (!edit) return;
    const away = (e: Event) => { if (!(e.target as Element).closest?.("svg.dial")) setEdit(null); };
    const esc = (e: globalThis.KeyboardEvent) => { if (e.key === "Escape") setEdit(null); };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", esc); };
  }, [edit]);
  useEffect(() => () => onEditRef.current?.(null), []);
  /** Take hold of what is under the finger. A grip that starts a hold can't also be a tap. */
  const takeGrip = (e: { pointerId: number; clientX: number; clientY: number }, part: Band, m: number, tap: boolean) => {
    const [a, b] = bandSpan(part), t = targetAt(a, b, day.breaks[part], m);
    if (!t) return false;
    grip.current = { id: e.pointerId, part, t, base: day, at: m, last: m, total: 0, x: e.clientX, y: e.clientY, tap };
    return true;
  };
  const apply = (base: DayEdges, part: Band, t: Target, d: number) =>
    t.kind === "band" ? dragBand(base, part, t.grip, d) : dragBreak(base, part, t.i, t.grip, d);
  const dragTo = (m: number, cx: number, cy: number) => {
    const g = grip.current!;
    if (Math.hypot(cx - g.x, cy - g.y) > 6) g.tap = false;
    g.total += turnDiff(g.last, m);
    g.last = m;
    const next = apply(g.base, g.part, g.t, g.total);
    if (!sameDay(next, draft ?? g.base)) { haptic(3); setDraft(next); }
  };
  const letGo = () => {
    const g = grip.current;
    if (!g) return;
    grip.current = null;
    setDraft(null);
    // A tap on the band cuts a break there; a tap on a break joins the band again.
    if (g.tap && g.t.grip === "move") {
      const next = g.t.kind === "band" ? cutBand(edges, g.part, g.at) : joinBreak(edges, g.part, g.t.i);
      if (!sameDay(next, edges)) { haptic(10); p.onDay?.(next); }
      return;
    }
    if (draft && !sameDay(draft, edges)) p.onDay?.(draft);
  };
  // Tap a sky mark for a small bubble. Touch circles are larger than the marks but stay
  // on the sky: between the centre (r 67) and the bead ring (r 146), so beads and Focus keep their taps.
  const [tipAt, setTipAt] = useState<{ kind: TipKind; x: number; y: number } | null>(null);
  useEffect(() => {
    if (!tipAt) return;
    const close = (e: Event) => { if (!(e.target as Element).closest?.(".sky-hit, .sky-tip")) setTipAt(null); };
    const t = window.setTimeout(() => setTipAt(null), 6000);
    document.addEventListener("pointerdown", close);
    return () => { window.clearTimeout(t); document.removeEventListener("pointerdown", close); };
  }, [tipAt]);
  const local = (cx: number, cy: number) => {
    const m = svg.current?.getScreenCTM();
    if (!m) return null;
    const pt = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    const dx = pt.x - C, dy = pt.y - C, r = Math.hypot(dx, dy);
    const turn = ((Math.atan2(dx, -dy) / TAU) + 1) % 1;
    return { r, minute: (((turn - 0.5) * 1440) % 1440 + 1440) % 1440 };
  };
  // Keep the page from scrolling while a finger is on the bead ring or a band (iOS needs a non-passive listener).
  const owns = useRef<(r: number, m: number) => boolean>(() => false);
  owns.current = (r, m) => (edit ? r >= 128 && r <= 200 : r >= RING_IN && r <= RING_OUT && (p.slots.length > 0 || bandAt(m) != null));
  useEffect(() => {
    const el = svg.current;
    if (!el) return;
    const stop = (e: TouchEvent) => {
      const t = e.touches[0], q = t && local(t.clientX, t.clientY);
      if (q && owns.current(q.r, q.minute)) e.preventDefault();
    };
    el.addEventListener("touchstart", stop, { passive: false });
    return () => el.removeEventListener("touchstart", stop);
  }, []);
  const near = probe != null ? nearestSlot(p.slots, probe) : null;
  const lastNear = useRef<number | null>(null);
  useEffect(() => {
    if (near != null && near !== lastNear.current && pressed.current) haptic(4);
    lastNear.current = near;
  }, [near]);
  const onDown = (e: PointerEvent<SVGSVGElement>) => {
    swallow.current = false;
    const q = local(e.clientX, e.clientY);
    if (!q) return;
    if (edit) {
      // While a band is lifted: take an end or its middle; a press anywhere else puts it down.
      if (q.r >= 128 && q.r <= 200 && takeGrip(e, edit, q.minute, true)) {
        e.currentTarget.setPointerCapture(e.pointerId);
        haptic(6);
      } else { swallow.current = true; setEdit(null); haptic(6); }
      return;
    }
    if (q.r < RING_IN || q.r > RING_OUT) return;
    // A bead under the finger wins; outside the beads (or past them, at the rim) the band underneath is held.
    const hit = q.r <= 180 ? nearestSlot(p.slots, q.minute, 20) : null;
    const band = hit == null ? bandAt(q.minute) : null;
    if (!p.slots.length && !band) return;
    pressed.current = { id: e.pointerId, moved: false, x: e.clientX, y: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
    if (p.slots.length && !band) setProbe(q.minute);
    window.clearTimeout(holdT.current);
    if (p.onLong && hit != null) holdT.current = window.setTimeout(() => {
      if (!pressed.current || pressed.current.moved) return;
      pressed.current = null; setProbe(null); haptic(15); p.onLong!(hit);
    }, 500);
    else if (band) holdT.current = window.setTimeout(() => {
      if (!pressed.current || pressed.current.moved) return;
      // Lift the band; keep the finger down and it moves (or stretches, from an end) straight away.
      pressed.current = null; setProbe(null); haptic(15); setEdit(band);
      takeGrip(e, band, q.minute, false);
    }, 500);
  };
  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const q = local(e.clientX, e.clientY);
    if (!q) return;
    if (grip.current?.id === e.pointerId) { dragTo(q.minute, e.clientX, e.clientY); return; }
    if (pressed.current) {
      if (Math.hypot(e.clientX - pressed.current.x, e.clientY - pressed.current.y) > 6) pressed.current.moved = true;
      setProbe(q.minute);
    } else if (e.pointerType === "mouse") {
      setProbe(q.r >= RING_IN && q.r <= RING_OUT && p.slots.length ? q.minute : null);
    }
  };
  const onUp = (e: PointerEvent<SVGSVGElement>) => {
    window.clearTimeout(holdT.current);
    if (grip.current) { letGo(); return; }
    if (!pressed.current) return;
    const q = local(e.clientX, e.clientY);
    pressed.current = null;
    const m = q ? q.minute : probe;
    if (m != null) {
      const hit = nearestSlot(p.slots, m, 20);
      if (hit != null) p.onPick(hit);
    }
    if (e.pointerType !== "mouse") setProbe(null);
  };
  const onCancel = () => { window.clearTimeout(holdT.current); pressed.current = null; setProbe(null); letGo(); };
  // A press that put a band down doesn't also start the timer or open a bubble.
  const unlessSwallowed = <A,>(fn: (a: A) => void) => (a: A) => { if (swallow.current) { swallow.current = false; return; } fn(a); };
  const nudge = (part: Band, t: Target) => (e: KeyboardEvent) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowUp" ? 15 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -15 : 0;
    const to = (next: DayEdges) => { e.preventDefault(); if (!sameDay(next, edges)) p.onDay?.(next); };
    if (step) to(apply(edges, part, t, step));
    else if (t.kind === "band" && t.grip === "move" && (e.key === "b" || e.key === "B")) {
      // cut a break in the middle of the longest piece
      const [a, b] = bandOf(edges, part), cuts = [a, ...edges.breaks[part].flatMap((g) => [g.from, g.to]), b];
      let best = 0;
      for (let k = 0; k < cuts.length; k += 2) if (span(cuts[k], cuts[k + 1]) > span(cuts[best], cuts[best + 1])) best = k;
      to(cutBand(edges, part, cuts[best] + span(cuts[best], cuts[best + 1]) / 2));
    } else if (t.kind === "break" && (e.key === "Delete" || e.key === "Backspace")) to(joinBreak(edges, part, t.i));
    else if (e.key === "Enter" || e.key === "Escape") { e.preventDefault(); setEdit(null); }
  };
  const probeSlot = near != null ? p.slots.find((x) => x.m === near) : null;

  const paint = skyPainter(p.sky);
  const ink = (m: number) => paint(m).l > 0.55;
  const [face, rim, halo] = FACE[p.theme];
  const prog = Math.max(0, Math.min(1, 1 - p.timer.left / p.timer.total));
  const mm = Math.floor(p.timer.left / 60000), ss = Math.floor((p.timer.left % 60000) / 1000);
  const timerText = ss ? `${mm} min ${ss} s` : `${mm} min`;
  const dayNow = p.sky ? sunUp(p.sky, p.now) : false;
  const orb = P(p.now, 86), n1 = P(p.now, 128), n2 = P(p.now, 172), sub = polar(50, prog);
  const key = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
  };
  const moonText = p.moon ? ` Moon: ${moonName(p.moon.phase).toLowerCase()}, ${Math.round(p.moon.lit * 100)}% lit.` : "";
  const label0 = p.sky?.sunrise != null && p.sky.sunset != null ? `Daylight ${hm(p.sky.sunrise)} to ${hm(p.sky.sunset)}.` : p.sky ? (p.sky.polar === "night" ? "The sun stays down today." : "The sun stays up today.") : "No location set.";
  const label = label0 + moonText;
  const marks: { kind: TipKind; x: number; y: number; r: number; label: string }[] = [];
  if (p.tip && p.sky) {
    if (p.sky.sunrise != null) { const q = P(p.sky.sunrise, 125); marks.push({ kind: "sunrise", ...q, r: 18, label: "Sunrise" }); }
    if (p.sky.sunset != null) { const q = P(p.sky.sunset, 125); marks.push({ kind: "sunset", ...q, r: 18, label: "Sunset" }); }
    const k: TipKind = dayNow ? "sun" : p.moon ? "moon" : "star";
    const q = P(p.moon && !dayNow ? p.moon.m : p.now, 86);
    marks.push({ kind: k, ...q, r: 18, label: k === "sun" ? "The sun" : k === "moon" ? "The moon" : "Night marker" });
  }
  const tapMark = (e: MouseEvent) => {
    const m = svg.current?.getScreenCTM();
    if (!m || !marks.length) return;
    const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const best = marks.reduce((a, b) => (Math.hypot(b.x - pt.x, b.y - pt.y) < Math.hypot(a.x - pt.x, a.y - pt.y) ? b : a));
    haptic(6);
    setTipAt((cur) => (cur?.kind === best.kind ? null : { kind: best.kind, x: best.x, y: best.y }));
  };
  const tip = tipAt && p.tip ? p.tip(tipAt.kind) : null;
  // Keep the bubble inside the dial: measure it, then slide it back in from either edge.
  const tipRef = useRef<HTMLDivElement>(null);
  const [tipShift, setTipShift] = useState(0);
  useLayoutEffect(() => {
    const el = tipRef.current, wrap = el?.parentElement;
    if (!el || !wrap) { setTipShift(0); return; }
    // layout sizes, not the animated ones: the bubble is centred on its point (translate -50%)
    const left = (tipAt!.x / 360) * wrap.clientWidth - el.offsetWidth / 2, right = left + el.offsetWidth, pad = 6;
    setTipShift(left < pad ? pad - left : right > wrap.clientWidth - pad ? wrap.clientWidth - pad - right : 0);
  }, [tipAt?.kind, tipAt?.x, tip?.title]);
  return (
    <div className="dial-wrap">
    <svg ref={svg} className={`dial${probe != null ? " probing" : ""}${edit ? " editing" : ""}`} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onCancel} onPointerLeave={(e) => { if (e.pointerType === "mouse" && !pressed.current) setProbe(null); }} role="group" aria-label={`24-hour dial. ${label} Now ${hm(p.now)}.`} viewBox="0 0 360 360">
      <defs>
        <radialGradient id="sunGlow"><stop offset="0" stopColor="#ffe9a8" stopOpacity="0.95" /><stop offset="0.35" stopColor="#ffd36b" stopOpacity="0.55" /><stop offset="1" stopColor="#ffd36b" stopOpacity="0" /></radialGradient>
        <radialGradient id="nightGlow"><stop offset="0" stopColor="#ffffff" stopOpacity="0.7" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></radialGradient>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>
      <circle cx={C} cy={C} r={177} fill="rgba(20,45,36,0.035)" />
      <circle cx={C} cy={C} r={160} fill="none" stroke="rgba(20,45,36,0.09)" strokeWidth={18} />
      <circle cx={C} cy={C} r={138} fill="none" stroke="rgba(20,45,36,0.09)" strokeWidth={10} />
      {(["sleep", "work"] as const).map((b) => {
        if (b === "work" && !p.work) return null;
        const [from, to] = bandSpan(b), len = span(from, to), on = edit === b, gaps = day.breaks[b];
        const colour = b === "sleep" ? p.sleepColour : p.work!.colour;
        const name = b === "sleep" ? "Sleep" : "Work", gapName = b === "sleep" ? "Awake" : "Break";
        if (b === "work" && len <= 10 && !on) return null;
        const thin = b === "work" && !p.work!.band && !on;
        const width = on ? 24 : thin ? 4 : 18, inset = b === "work" ? 4 : 0;
        // the band in pieces between its breaks: flat where a break cuts it, round at its two ends
        const cuts = [from + inset, ...gaps.flatMap((g) => [g.from, g.to]), to - inset];
        const pieces = Array.from({ length: cuts.length / 2 }, (_, k) => arc(160, cuts[2 * k], cuts[2 * k + 1]));
        const cap = (m: number) => { const q = P(m, 160); return <circle cx={q.x} cy={q.y} r={width / 2} fill={colour} />; };
        const handle = (key: string, m: number, label: string, t: Target, big: boolean) => {
          const q = P(m, 160), a = P(m, big ? 153 : 155), z = P(m, big ? 167 : 165);
          return (
            <g key={key} className="handle" role="slider" tabIndex={0} aria-label={label} aria-valuemin={0} aria-valuemax={1439} aria-valuenow={m} aria-valuetext={hm(m)} onKeyDown={nudge(b, t)}>
              <circle cx={q.x} cy={q.y} r={big ? 11 : 8.5} fill="#fffdf7" stroke={colour} strokeWidth={big ? 3 : 2.5} />
              <line x1={a.x} y1={a.y} x2={z.x} y2={z.y} stroke={colour} strokeWidth={2} strokeLinecap="round" />
            </g>
          );
        };
        const net = netLen(day, b), more = gaps.length ? ` with ${gaps.length} ${gaps.length > 1 ? "breaks" : "break"}` : "";
        return (
          <g key={b} className={on ? "band lifted" : edit ? "band dim" : "band"}>
            {on && pieces.map((d, k) => <path key={`h${k}`} d={d} fill="none" stroke={colour} strokeWidth={34} strokeOpacity={0.22} strokeLinecap={gaps.length ? "butt" : "round"} pointerEvents="none" />)}
            <g opacity={b === "sleep" || on ? 1 : thin ? 0.5 : 0.75}
              {...(p.onDay ? {
                role: "button", tabIndex: edit && !on ? -1 : 0, "aria-pressed": on,
                "aria-label": `${name} ${hm(from)} to ${hm(to)}, ${duration(net)}${more}. ${on ? "Arrow keys move it; B cuts a break; Enter when done." : "Press to adjust."}`,
                onKeyDown: on ? nudge(b, { kind: "band", grip: "move" }) : key(() => setEdit(b)),
              } : {})}>
              <title>{`${name} ${hm(from)} to ${hm(to)}`}</title>
              {pieces.map((d, k) => <path key={k} className={intro.current ? "draw" : undefined} pathLength={1} d={d} fill="none" stroke={colour} strokeWidth={width}
                strokeLinecap={gaps.length ? "butt" : "round"} style={b === "work" && intro.current ? { animationDelay: ".15s" } : undefined} />)}
              {gaps.length > 0 && <>{cap(from + inset)}{cap(to - inset)}</>}
            </g>
            {on && gaps.map((g, i) => (
              <path key={`g${i}`} className="gap" d={arc(160, g.from, g.to)} fill="none" stroke={colour} strokeWidth={2} strokeDasharray="2 3" strokeOpacity={0.8}
                role="button" tabIndex={0} aria-label={`${gapName} ${hm(g.from)} to ${hm(g.to)}. Arrow keys move it; Delete closes it.`} onKeyDown={nudge(b, { kind: "break", i, grip: "move" })} />
            ))}
            {on && gaps.flatMap((g, i) => [
              handle(`s${i}`, g.from, `${gapName} ${i + 1} starts`, { kind: "break", i, grip: "start" }, false),
              handle(`e${i}`, g.to, `${gapName} ${i + 1} ends`, { kind: "break", i, grip: "end" }, false),
            ])}
            {on && handle("start", from, b === "sleep" ? "Bedtime" : "Work starts", { kind: "band", grip: "start" }, true)}
            {on && handle("end", to, b === "sleep" ? "Wake-up" : "Work ends", { kind: "band", grip: "end" }, true)}
          </g>
        );
      })}
      {p.slots.map((s, i) => {
        const g = probe != null ? lens(circDist(s.m + 12.5, probe)) : 0;
        const pt = P(s.m + 12.5, 160 + 12 * g), on = p.sel === s.m || near === s.m;
        // beads under a lifted band step aside, so its handles stay clear
        const under = edit != null && span(bandSpan(edit)[0], s.m) < span(...bandSpan(edit));
        return (
          <circle
            key={s.m}
            className="bead pop"
            cx={pt.x}
            cy={pt.y}
            r={(on ? 8.5 : 6.2) * (1 + 1.1 * g)}
            fill={s.state === "missed" ? "#fbefe9" : s.colour ?? "#fbf7ee"}
            fillOpacity={s.state === "missed" ? 1 : s.colour && s.state !== "done" ? 0.5 : 1}
            stroke={on ? "#142d24" : s.state === "missed" ? MISSED : s.colour ? (s.state === "done" ? s.colour : "transparent") : "rgba(20,45,36,0.3)"}
            strokeWidth={s.state === "missed" ? 2.2 : 2}
            strokeDasharray={s.state === "missed" ? "3 2.4" : undefined}
            style={{ animationDelay: `${0.25 + i * 0.015}s`, opacity: under ? 0 : undefined }}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`${s.name} session, ${hm(s.m)} to ${hm(s.m + 25)}${s.state ? `, ${s.state}` : ""}`}
            onKeyDown={key(() => p.onPick(s.m))}
          />
        );
      })}
      {p.focus.map((f, i) => (
        <path key={i} className="draw" pathLength={1} d={arc(138, f.at, f.at + 25)} fill="none" stroke={f.colour} strokeWidth={10} strokeLinecap="round" />
      ))}
      <g className="fade" pointerEvents="none">
        {Array.from({ length: 288 }, (_, i) => {
          const t = turnOf(i * 5);
          const c = paint(i * 5 + 2.5).c;
          return <path key={i} data-m={i * 5 + 2} d={sectorT(125, t, t + 5.4 / 1440)} fill={c} stroke={c} strokeWidth={0.6} />;
        })}
      </g>
      <circle cx={C} cy={C} r={125.5} fill="none" stroke="rgba(20,45,36,0.28)" strokeWidth={1.5} pointerEvents="none" />
      {Array.from({ length: 24 }, (_, h) => {
        const a = P(h * 60, 125), b = P(h * 60, h % 6 ? 120 : 114);
        return <line key={h} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={ink(h * 60) ? "rgba(70,45,10,0.4)" : "rgba(255,255,255,0.4)"} strokeWidth={h % 6 ? 1 : 2} strokeLinecap="round" pointerEvents="none" />;
      })}
      {[0, 6, 12, 18].map((h) => {
        const q = P(h * 60, 102);
        return <text key={h} x={q.x} y={q.y} textAnchor="middle" dominantBaseline="central" className="dial-num" fill={ink(h * 60) ? "#6b4d1c" : "rgba(255,255,255,0.75)"} pointerEvents="none">{String(h).padStart(2, "0")}</text>;
      })}
      {p.sky && [p.sky.sunrise, p.sky.sunset].map((m, i) => {
        if (m == null) return null;
        const q = P(m, 125), out = P(m, 135), rise = i === 0;
        const ahead = span(p.now, m), ago = span(m, p.now);
        // strongest in the hour before it happens, faint once it has passed
        const strength = ahead <= 90 ? 1 : ago <= 30 ? 0.8 : ahead < ago ? 0.55 : 0.3;
        const c = rise ? "#f2b84b" : "#ee8a5a";
        return (
          <g key={i} pointerEvents="none" opacity={0.55 + 0.45 * strength}>
            {p.glow && <circle cx={q.x} cy={q.y} r={7 + 6 * strength} fill={c} className="breathe" style={{ opacity: 0.35 * strength, animationDuration: `${rise ? 3.2 : 4}s` }} />}
            <line x1={q.x} y1={q.y} x2={out.x} y2={out.y} stroke={c} strokeWidth={1.6} strokeLinecap="round" strokeDasharray={rise ? undefined : "2 2"} />
            <circle cx={q.x} cy={q.y} r={4.8} fill={c} stroke="#0a1d19" strokeWidth={1.4} />
            <path d={rise ? `M${q.x - 2.4} ${q.y + 0.9} L${q.x} ${q.y - 1.6} L${q.x + 2.4} ${q.y + 0.9}` : `M${q.x - 2.4} ${q.y - 0.9} L${q.x} ${q.y + 1.6} L${q.x + 2.4} ${q.y - 0.9}`} fill="none" stroke="#0a1d19" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
            <title>{`${rise ? "Sunrise" : "Sunset"} ${hm(m)}`}</title>
          </g>
        );
      })}
      {p.sky && (dayNow ? (() => {
        const h = Math.max(0, Math.min(1, (p.sunAlt ?? 20) / 45));
        const core = h > 0.35 ? "#fff4cc" : "#ffe0a8", ring = h > 0.35 ? "#f0b53d" : "#e8894a";
        return (
          <g pointerEvents="none">
            <circle cx={orb.x} cy={orb.y} r={20 + 12 * h} fill="url(#sunGlow)" className={p.glow ? "breathe" : undefined} style={{ opacity: 0.55 + 0.45 * h }} />
            <g className={p.glow ? "spin" : undefined} style={{ transformOrigin: `${orb.x}px ${orb.y}px` }}>
              {Array.from({ length: 8 }, (_, k) => { const t = k / 8, x1 = orb.x + 12 * Math.sin(t * TAU), y1 = orb.y - 12 * Math.cos(t * TAU), x2 = orb.x + (15 + 3 * h) * Math.sin(t * TAU), y2 = orb.y - (15 + 3 * h) * Math.cos(t * TAU); return <line key={k} x1={r2(x1)} y1={r2(y1)} x2={r2(x2)} y2={r2(y2)} stroke={ring} strokeWidth={1.8} strokeLinecap="round" />; })}
            </g>
            <circle cx={orb.x} cy={orb.y} r={9} fill={core} stroke={ring} strokeWidth={2} />
          </g>
        );
      })() : p.moon ? null : (
        // At night with no moon up, "now" is a small four-point star, so it can't be taken for the moon.
        <g pointerEvents="none" className="night-star"><circle cx={orb.x} cy={orb.y} r={9} fill="url(#nightGlow)" opacity={0.55} className={p.glow ? "breathe" : undefined} /><path d={starPath(orb.x, orb.y, 6.5, 1.6)} fill="#f4f1e6" /></g>
      ))}
      {p.moon && (() => {
        // Drawn only while it is up and the sky is dark; it rides the hand of the clock as the sun does by day.
        const q = P(p.moon.m, 86), lit = p.moon.lit;
        return (
          <g pointerEvents="none" aria-hidden="true">
            <circle cx={q.x} cy={q.y} r={12 + 6 * lit} fill="url(#nightGlow)" className={p.glow ? "breathe" : undefined} style={{ opacity: 0.3 + 0.6 * lit, animationDuration: "5s" }} />
            <circle cx={q.x} cy={q.y} r={8.5} fill="#24343d" stroke="rgba(230,236,242,0.7)" strokeWidth={0.9} />
            <path d={moonPath(q.x, q.y, 8.5, p.moon.phase)} fill="#f2f4f6" />
            <circle cx={q.x - 2.6} cy={q.y - 2.1} r={1.7} fill="#c3cbd2" opacity={0.55} />
            <circle cx={q.x + 2.3} cy={q.y + 2.9} r={1.1} fill="#c3cbd2" opacity={0.5} />
          </g>
        );
      })()}
      <line x1={n1.x} y1={n1.y} x2={n2.x} y2={n2.y} stroke="#142d24" strokeWidth={2.5} strokeLinecap="round" pointerEvents="none" />
      <circle cx={n2.x} cy={n2.y} r={4} fill="#142d24" pointerEvents="none" />
      <circle cx={C} cy={C + 3} r={68} fill="rgba(20,30,25,0.22)" filter="url(#soft)" pointerEvents="none" />
      <circle cx={C} cy={C} r={67} fill={halo} />
      <circle cx={C} cy={C} r={62} fill={face} stroke={rim} strokeWidth={3} />
      {prog > 0.001 && <path d={sectorT(52, 0, Math.min(0.9999, prog))} fill={p.timer.colour} fillOpacity={0.2} />}
      {Array.from({ length: 25 }, (_, i) => {
        const big = i % 5 === 0, a = polar(59, i / 25), b = polar(big ? 51 : 55, i / 25);
        return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={big ? rim : "rgba(20,45,36,0.35)"} strokeWidth={big ? 1.8 : 0.9} />;
      })}
      {[0, 5, 10, 15, 20].map((n) => {
        const q = polar(47, n / 25);
        return <text key={n} x={q.x} y={q.y} textAnchor="middle" dominantBaseline="central" className="dial-sub" fill="rgba(20,45,36,0.55)">{n}</text>;
      })}
      {prog > 0.001 && <line x1={C} y1={C} x2={sub.x} y2={sub.y} stroke={p.timer.colour} strokeWidth={2.4} strokeLinecap="round" pointerEvents="none" className="subhand" />}
      <circle cx={C} cy={C} r={4.5} fill={p.timer.colour} stroke={face} strokeWidth={1.5} pointerEvents="none" />
      <g role="button" tabIndex={0} aria-label={`${p.timer.name} timer, ${timerText} left. ${p.timer.running ? "Pause" : "Start"}.`} onClick={unlessSwallowed(() => p.onToggle())} onKeyDown={key(p.onToggle)} className="centre">
        <circle cx={C} cy={C} r={62} fill="transparent" />
        {edit ? (() => {
          const [from, to] = bandSpan(edit);
          return (
            <g pointerEvents="none">
              <rect x={126} y={138} width={108} height={70} rx={14} fill={rim} />
              <text x={C} y={156} textAnchor="middle" className="dial-act" fill="#f4efe3">{edit.toUpperCase()}</text>
              <text x={C} y={176} textAnchor="middle" className="dial-probe" fill="#f4efe3">{`${hm(from)}–${hm(to)}`}</text>
              <text x={C} y={196} textAnchor="middle" className="dial-sub" fill="#f4efe3" fillOpacity={0.8}>{duration(netLen(day, edit)) + (day.breaks[edit].length ? ` · ${day.breaks[edit].length} ${day.breaks[edit].length > 1 ? "breaks" : "break"}` : "")}</text>
            </g>
          );
        })() : probeSlot ? (
          <g pointerEvents="none">
            <rect x={138} y={149} width={84} height={48} rx={12} fill={rim} />
            <text x={C} y={167} textAnchor="middle" className="dial-act" fill="#f4efe3">{probeSlot.name.toUpperCase()}</text>
            <text x={C} y={187} textAnchor="middle" className="dial-probe" fill="#f4efe3">{hm(probeSlot.m)}</text>
          </g>
        ) : (
          <text x={C} y={p.timer.running || prog > 0.001 ? 162 : 168} textAnchor="middle" className="dial-act" fill={rim}>{p.timer.name.toUpperCase()}</text>
        )}
      </g>
      {marks.map((k) => (
        <circle key={k.kind} className="sky-hit" cx={k.x} cy={k.y} r={k.r} fill="transparent" role="button" tabIndex={0} aria-label={`${k.label}: what is it?`}
          onClick={unlessSwallowed(tapMark)} onKeyDown={key(() => setTipAt({ kind: k.kind, x: k.x, y: k.y }))} />
      ))}
    </svg>
      {tip && tipAt && (
        <div key={tipAt.kind} ref={tipRef} className={`sky-tip ${tipAt.y > 180 ? "above" : "below"}`} role="status"
          style={{ left: `${(tipAt.x / 360) * 100}%`, top: `${(tipAt.y / 360) * 100}%`, marginLeft: tipShift }}>
          <b>{tip.title}</b>
          <span>{tip.line}</span>
        </div>
      )}
    </div>
  );
}

export const Dial = memo(DialImpl);
