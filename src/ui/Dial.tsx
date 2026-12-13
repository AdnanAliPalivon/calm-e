/**
 * The Calm-e dial (locked design, 13 Dec 2026): the sky painted from the
 * engine's sun times in the middle, what you did as the inner ring, your plan
 * as beads on the outer ring, and a 25-minute stopwatch at the heart.
 * Midnight at the bottom, noon at the top, as in Polivon.
 */
import { memo, type KeyboardEvent, type MouseEvent } from "react";
import type { DaySky } from "@/engines/sky";
import { sunUp } from "@/engines/sky";
import { hm, span, type ThemeId } from "@/domain/model";

export type SkyPart = "day" | "civil" | "astro" | "night" | "sun" | "plan" | "done" | "now" | "pomo" | "sleep";

export interface DialSlot {
  m: number;
  name: string;
  colour: string | null;
  done: boolean;
}

export interface DialProps {
  theme: ThemeId;
  sky: DaySky | null;
  now: number;
  sleepStart: number;
  sleepEnd: number;
  sleepColour: string;
  slots: DialSlot[];
  sel: number | null;
  focus: { at: number; colour: string }[];
  timer: { left: number; total: number; running: boolean; name: string; colour: string };
  onPick: (m: number) => void;
  onToggle: () => void;
  onExplain: (p: SkyPart) => void;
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

const FACE: Record<ThemeId, [string, string, string]> = {
  forest: ["#f2f7f3", "#1f4a3e", "#e6eee7"],
  citrine: ["#fffdf7", "#7a5200", "#f8eed4"],
  glass: ["#f4f8f7", "#0c2622", "#eef3f1"],
};

function DialImpl(p: DialProps) {
  const paint = skyPainter(p.sky);
  const ink = (m: number) => paint(m).l > 0.55;
  const [face, rim, halo] = FACE[p.theme];
  const prog = Math.max(0, Math.min(1, 1 - p.timer.left / p.timer.total));
  const mm = Math.floor(p.timer.left / 60000), ss = Math.floor((p.timer.left % 60000) / 1000);
  const timerText = `${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  const dayNow = p.sky ? sunUp(p.sky, p.now) : false;
  const orb = P(p.now, 86), n1 = P(p.now, 128), n2 = P(p.now, 172), sub = polar(50, prog);
  const clickSky = (e: MouseEvent<SVGGElement>) => {
    const m = Number((e.target as SVGElement).dataset.m);
    if (Number.isFinite(m)) p.onExplain(skyPartAt(p.sky, m));
  };
  const key = (fn: () => void) => (e: KeyboardEvent) => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); fn(); }
  };
  const label = p.sky?.sunrise != null && p.sky.sunset != null ? `Daylight ${hm(p.sky.sunrise)} to ${hm(p.sky.sunset)}.` : p.sky ? (p.sky.polar === "night" ? "The sun stays down today." : "The sun stays up today.") : "No location set.";
  return (
    <svg className="dial" role="group" aria-label={`24-hour dial. ${label} Now ${hm(p.now)}.`} viewBox="0 0 360 360">
      <defs>
        <radialGradient id="sunGlow"><stop offset="0" stopColor="#ffe9a8" stopOpacity="0.95" /><stop offset="0.35" stopColor="#ffd36b" stopOpacity="0.55" /><stop offset="1" stopColor="#ffd36b" stopOpacity="0" /></radialGradient>
        <radialGradient id="nightGlow"><stop offset="0" stopColor="#ffffff" stopOpacity="0.7" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" /></radialGradient>
        <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" /></filter>
      </defs>
      <circle cx={C} cy={C} r={177} fill="rgba(20,45,36,0.035)" />
      <circle cx={C} cy={C} r={160} fill="none" stroke="rgba(20,45,36,0.09)" strokeWidth={18} />
      <circle cx={C} cy={C} r={138} fill="none" stroke="rgba(20,45,36,0.09)" strokeWidth={10} />
      <path className="draw" pathLength={1} d={arc(160, p.sleepStart, p.sleepEnd)} fill="none" stroke={p.sleepColour} strokeWidth={18} strokeLinecap="round" onClick={() => p.onExplain("sleep")} style={{ cursor: "help" }}>
        <title>{`Sleep ${hm(p.sleepStart)} to ${hm(p.sleepEnd)}`}</title>
      </path>
      {p.slots.map((s, i) => {
        const pt = P(s.m + 12.5, 160), on = p.sel === s.m;
        return (
          <circle
            key={s.m}
            className="bead pop"
            cx={pt.x}
            cy={pt.y}
            r={on ? 8.5 : 6.2}
            fill={s.colour ?? "transparent"}
            fillOpacity={s.colour && !s.done ? 0.5 : 1}
            stroke={on ? "#142d24" : s.colour ? (s.done ? s.colour : "transparent") : "rgba(20,45,36,0.3)"}
            strokeWidth={2}
            style={{ animationDelay: `${0.25 + i * 0.015}s` }}
            role="button"
            tabIndex={0}
            aria-pressed={on}
            aria-label={`${s.name} session, ${hm(s.m)} to ${hm(s.m + 25)}${s.done ? ", done" : ""}`}
            onClick={() => p.onPick(s.m)}
            onKeyDown={key(() => p.onPick(s.m))}
          />
        );
      })}
      {p.focus.map((f, i) => (
        <path key={i} className="draw" pathLength={1} d={arc(138, f.at, f.at + 25)} fill="none" stroke={f.colour} strokeWidth={10} strokeLinecap="round" onClick={() => p.onExplain("done")} />
      ))}
      <g className="fade" onClick={clickSky} style={{ cursor: "help" }}>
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
        const q = P(m, 125);
        return (
          <g key={i} onClick={() => p.onExplain("sun")} style={{ cursor: "help" }}>
            <circle cx={q.x} cy={q.y} r={9} fill="#d9a943" opacity={0.35} className="glint" />
            <circle cx={q.x} cy={q.y} r={4.5} fill="#d9a943" stroke="#0a1d19" strokeWidth={1.5}><title>{`${i ? "Sunset" : "Sunrise"} ${hm(m)}`}</title></circle>
          </g>
        );
      })}
      {p.sky && (dayNow ? (
        <g pointerEvents="none"><circle cx={orb.x} cy={orb.y} r={26} fill="url(#sunGlow)" /><circle cx={orb.x} cy={orb.y} r={9} fill="#fff4cc" stroke="#f0b53d" strokeWidth={2} /></g>
      ) : (
        <g pointerEvents="none"><circle cx={orb.x} cy={orb.y} r={14} fill="url(#nightGlow)" /><circle cx={orb.x} cy={orb.y} r={4.5} fill="#ffffff" /></g>
      ))}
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
      <g role="button" tabIndex={0} aria-label={`${p.timer.name} timer, ${timerText} left. ${p.timer.running ? "Pause" : "Start"}.`} onClick={p.onToggle} onKeyDown={key(p.onToggle)} className="centre">
        <circle cx={C} cy={C} r={62} fill="transparent" />
        <text x={C} y={164} textAnchor="middle" className="dial-act" fill={rim}>{p.timer.name.toUpperCase()}</text>
        <rect x={151} y={182} width={58} height={22} rx={5} fill={rim} />
        <text x={C} y={198} textAnchor="middle" className="dial-time" fill="#f4efe3">{timerText}</text>
      </g>
    </svg>
  );
}

export const Dial = memo(DialImpl);
