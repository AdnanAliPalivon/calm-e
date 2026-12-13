/**
 * Three ways to draw your peaks: a mountain range with a trail to each summit,
 * a topographic trail map, and one mountain per goal. Each trail starts on the
 * day you named the peak; the marker sits as far up as the days that have passed.
 * Shapes come from the peak's name, so a peak always looks the same.
 */
import { useId } from "react";
import { MONTHS, type ThemeId } from "@/domain/model";
import type { DateKey } from "@/engines/types";

export interface Goal { id: string; name: string; date: DateKey; set: DateKey; left: number; done: number; total: number; worked: number; i: number;
  /** how far you have climbed: days worked ÷ days to the peak */
  f: number;
  /** how far the calendar has gone */
  t: number }
type Pt = { x: number; y: number };

const r2 = (v: number) => Math.round(v * 10) / 10;
const rng = (seed: number) => { let s = Math.abs(Math.floor(seed)) % 233280; return () => (s = (s * 9301 + 49297) % 233280) / 233280; };
export const seedOf = (t: string) => [...t].reduce((a, c) => a + c.charCodeAt(0), 7);
const shortDate = (k: string) => { const [, m, d] = k.split("-").map(Number); return `${d} ${MONTHS[m - 1]}`; };

export const GOAL_COLOURS: Record<ThemeId, string[]> = { forest: ["#2e9b85", "#8a6cc4", "#d0842a"], citrine: ["#3f8fc4", "#9a6cc8", "#d98f12"], glass: ["#25a88f", "#9a6ad8", "#e0901f"] };
const GOAL_TEXT: Record<ThemeId, string[]> = { forest: ["#1f6e5e", "#6a4fa3", "#9a5d12"], citrine: ["#2a6a96", "#7a4fa8", "#8a5a00"], glass: ["#1f6e5e", "#6a4fa3", "#9a5d12"] };

function smooth(pts: Pt[], n = 12): Pt[] {
  const out: Pt[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] ?? p2;
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ x: f(p0.x, p1.x, p2.x, p3.x), y: f(p0.y, p1.y, p2.y, p3.y) });
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
const dOf = (pts: Pt[]) => "M" + pts.map((p) => `${r2(p.x)} ${r2(p.y)}`).join(" L");
function cut(pts: Pt[], f: number) {
  const L = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const target = Math.max(0, Math.min(1, f)) * L[L.length - 1];
  let i = 1;
  while (i < pts.length - 1 && L[i] < target) i++;
  const seg = L[i] - L[i - 1] || 1, t = (target - L[i - 1]) / seg;
  const p = { x: r2(pts[i - 1].x + (pts[i].x - pts[i - 1].x) * t), y: r2(pts[i - 1].y + (pts[i].y - pts[i - 1].y) * t) };
  return { pts: [...pts.slice(0, i), p], p };
}

/** A mountain: lit face, shaded face and a snow cap. */
function mountain(cx: number, base: number, h: number, w: number, seed: number, snowF = 0.3) {
  const r = rng(seed), N = 8, top = { x: cx + (r() - 0.5) * w * 0.06, y: base - h };
  const left: Pt[] = [], right: Pt[] = [];
  for (let i = 0; i <= N; i++) { const t = i / N, j = i > 0 && i < N ? 1 : 0; left.push({ x: cx - (w / 2) * (1 - t) + (top.x - cx) * t + (r() - 0.5) * w * 0.05 * j, y: base - h * Math.pow(t, 1.15) + (r() - 0.5) * h * 0.07 * j }); }
  for (let i = 0; i <= N; i++) { const t = i / N, j = i > 0 && i < N ? 1 : 0; right.push({ x: top.x + (cx + w / 2 - top.x) * t + (r() - 0.5) * w * 0.05 * j, y: base - h + h * Math.pow(t, 0.85) + (r() - 0.5) * h * 0.07 * j }); }
  left[N] = top; right[0] = top;
  const P = (a: Pt[]) => a.map((p) => `${r2(p.x)} ${r2(p.y)}`).join(" L");
  const body = `M${P(left)} L${P(right.slice(1))} Z`;
  const mid = [{ x: top.x + w * 0.03, y: base - h * 0.55 }, { x: top.x - w * 0.02, y: base - h * 0.3 }, { x: cx + w * 0.08, y: base }];
  const shade = `M${P(right)} L${P(mid.slice().reverse())} Z`;
  const lvl = base - h * (1 - snowF);
  const ls = left.filter((p) => p.y <= lvl), rs = right.filter((p) => p.y <= lvl);
  const lEnd = ls[0] ?? top, rEnd = rs[rs.length - 1] ?? top;
  const jag: Pt[] = [];
  for (let i = 1; i < 6; i++) { const t = i / 6; jag.push({ x: rEnd.x + (lEnd.x - rEnd.x) * t, y: lvl + (i % 2 ? 10 + r() * 8 : -2 + r() * 4) }); }
  const snow = `M${P(ls)} L${P(rs.slice(1))} L${P(jag)} Z`;
  const snowShade = `M${P(rs)} L${r2(top.x + w * 0.02)} ${r2(lvl + 8)} Z`;
  return { body, shade, snow, snowShade, top };
}
const ridgeLine = (seed: number, base: number, amp: number, step: number, W: number, H: number) => {
  const r = rng(seed);
  let d = `M0 ${H} L0 ${base}`;
  for (let x = 0; x <= W; x += step) d += ` L${x} ${r2(base - amp * r())}`;
  return d + ` L${W} ${H} Z`;
};
const tent = (p: Pt, s = 1) => `M${r2(p.x - 6 * s)} ${r2(p.y + 4 * s)} L${r2(p.x)} ${r2(p.y - 6 * s)} L${r2(p.x + 6 * s)} ${r2(p.y + 4 * s)} Z`;
const camps = (pts: Pt[]) => [0.25, 0.5, 0.75].map((q) => ({ q, p: cut(pts, q).p }));

const SKY = {
  forest: { sky1: "#bcd3e3", sky2: "#f3dcc8", sky3: "#f7ead9", sun: "#ffd9a0", sunCore: "#fff3d6", far: "#a9bccd", hill: "#56786a", hill2: "#3f5f52", tree: "#2d4a3e", tent: "#d0842a", ink: "#24372f", m: [["#5f7d73", "#47635a"], ["#7f95a8", "#61788d"], ["#a3b5c7", "#8698ad"]] },
  citrine: { sky1: "#f6d89a", sky2: "#f7c79a", sky3: "#fbe6c8", sun: "#ffe08a", sunCore: "#fff6d8", far: "#d7b99d", hill: "#8a7a4c", hill2: "#6b5d36", tree: "#4f4426", tent: "#3f8fc4", ink: "#3b2e14", m: [["#8f7b5f", "#725f45"], ["#b39a83", "#957d67"], ["#d2bfae", "#b8a491"]] },
  glass: { sky1: "#0e2c3a", sky2: "#2f4c6b", sky3: "#c98f8a", sun: "#ffc4a8", sunCore: "#ffe6d6", far: "#3d5872", hill: "#163a33", hill2: "#0f2b26", tree: "#0a201c", tent: "#e0901f", ink: "#e9f0ee", m: [["#2f5a5a", "#22454a"], ["#4b6b88", "#3a5672"], ["#6f86a3", "#5a7090"]] },
};
const daysText = (g: Goal) => (g.left > 0 ? `${g.left} ${g.left === 1 ? "day" : "days"}` : g.left === 0 ? "Today" : "Reached");
const sceneLabel = (gs: Goal[]) => `${gs.length} ${gs.length === 1 ? "trail" : "trails"} from today: ${gs.map((g) => `${g.name}, ${g.worked} of ${g.total} days worked`).join("; ")}.`;

interface SceneProps { goals: Goal[]; theme: ThemeId; sel: string | null; onPick: (id: string) => void }

/** 1 · Range: three mountains at three distances, a trail from today's camp to each. */
export function RangeScene({ goals, theme, sel, onPick }: SceneProps) {
  const id = useId().replace(/:/g, "");
  const SC = SKY[theme], C = GOAL_COLOURS[theme], T = GOAL_TEXT[theme];
  const LAY = [{ cx: 292, base: 392, h: 150, w: 210, snow: 0.28 }, { cx: 96, base: 372, h: 205, w: 250, snow: 0.3 }, { cx: 214, base: 345, h: 268, w: 300, snow: 0.36 }];
  const camp = { x: 180, y: 420 };
  const scenes = goals.map((g) => {
    const L = LAY[g.i], m = mountain(L.cx, L.base, L.h, L.w, seedOf(g.name), L.snow), top = m.top, rr = rng(seedOf(g.name) + 11);
    const way: Pt[] = [camp];
    for (let j = 1; j <= 6; j++) { const f = j / 7; way.push({ x: camp.x + (top.x - camp.x) * Math.pow(f, 0.8) + (j % 2 ? 1 : -1) * (26 - j * 2.5) * (0.6 + rr() * 0.5), y: camp.y + (top.y + 6 - camp.y) * Math.pow(f, 1.1) }); }
    way.push({ x: top.x, y: top.y + 4 });
    const pts = smooth(way), w = cut(pts, g.f);
    return { g, L, m, pts, w, on: sel == null || sel === g.id };
  });
  const trees: string[] = [];
  const tr = rng(42);
  for (let k = 0; k < 20; k++) { const x = 8 + k * 18 + tr() * 8, y = 430 + tr() * 22, s = 0.8 + tr() * 0.6; if (Math.abs(x - 180) < 30) continue; trees.push(`M${r2(x)} ${r2(y - 22 * s)} L${r2(x + 7 * s)} ${r2(y)} L${r2(x - 7 * s)} ${r2(y)} Z`); }
  return (
    <svg className="scene" role="img" aria-label={sceneLabel(goals)} viewBox="0 0 360 462">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SC.sky1} /><stop offset="0.55" stopColor={SC.sky2} /><stop offset="1" stopColor={SC.sky3} /></linearGradient>
        <radialGradient id={`${id}u`}><stop offset="0" stopColor={SC.sun} stopOpacity="0.95" /><stop offset="0.3" stopColor={SC.sun} stopOpacity="0.5" /><stop offset="1" stopColor={SC.sun} stopOpacity="0" /></radialGradient>
        <linearGradient id={`${id}h`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={SC.sky3} stopOpacity="0" /><stop offset="1" stopColor={SC.sky3} stopOpacity="0.75" /></linearGradient>
      </defs>
      <rect width="360" height="462" fill={`url(#${id}s)`} />
      <circle cx="300" cy="118" r="90" fill={`url(#${id}u)`} />
      <circle cx="300" cy="118" r="17" fill={SC.sunCore} />
      {[[236, 146, 74, 0.6], [262, 156, 48, 0.45], [20, 150, 56, 0.35]].map(([x, y, w, o], k) => <rect key={k} x={x} y={y} width={w} height="5" rx="2.5" fill="#fff" opacity={o} />)}
      <g className="bird"><path d="M60 70 q5 -5 10 0 q5 -5 10 0 M92 84 q4 -4 8 0 q4 -4 8 0" fill="none" stroke={SC.ink} strokeWidth="1.4" strokeLinecap="round" opacity="0.55" /></g>
      <path d={ridgeLine(9, 300, 60, 24, 360, 470)} fill={SC.far} opacity="0.55" />
      {[...scenes].sort((a, b) => b.g.i - a.g.i).map(({ g, L, m, on }) => (
        <g key={g.id} className="goal" style={{ opacity: on ? 1 : 0.55 }}>
          <g className="mtn" style={{ animationDelay: `${0.05 + (2 - g.i) * 0.12}s` }}>
            <path d={m.body} fill={SC.m[g.i][0]} /><path d={m.shade} fill={SC.m[g.i][1]} />
            <path d={m.snow} fill="#fff" opacity="0.94" /><path d={m.snowShade} fill="#dfe7ee" opacity="0.9" />
          </g>
          <rect x="0" y={L.base - L.h * 0.5} width="360" height={L.h * 0.5} fill={`url(#${id}h)`} opacity={g.i === 2 ? 0.55 : g.i === 1 ? 0.3 : 0.1} />
        </g>
      ))}
      <path d={ridgeLine(21, 412, 18, 30, 360, 470)} fill={SC.hill} />
      <path d={ridgeLine(33, 440, 12, 26, 360, 470)} fill={SC.hill2} />
      {trees.map((t, k) => <path key={k} d={t} fill={SC.tree} />)}
      {scenes.map(({ g, m, pts, w, on }) => {
        const top = m.top, pw = 64;
        return (
          <g key={g.id} className="goal" style={{ opacity: on ? 1 : 0.3, cursor: "pointer" }} onClick={() => onPick(g.id)}>
            <path d={dOf(pts)} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" opacity="0.35" />
            <path d={dOf(pts)} fill="none" stroke={C[g.i]} strokeWidth="2.2" strokeDasharray="2 6" strokeLinecap="round" strokeLinejoin="round" opacity="0.95" />
            <path className="trail-walk" pathLength={1} d={dOf(w.pts)} fill="none" stroke={C[g.i]} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: `${0.5 + g.i * 0.15}s` }} />
            {camps(pts).map(({ q, p }) => <circle key={q} cx={p.x} cy={p.y} r="3.2" fill={q <= g.f ? C[g.i] : "#fff"} stroke={C[g.i]} strokeWidth="1.6" />)}
            <line x1={top.x} y1={top.y} x2={top.x} y2={top.y - 24} stroke={SC.ink} strokeWidth="1.5" />
            <path className="flag2" d={`M${top.x} ${r2(top.y - 24)} L${r2(top.x + 16)} ${r2(top.y - 19)} L${top.x} ${r2(top.y - 13)} Z`} fill={C[g.i]} />
            <rect x={r2(top.x - pw / 2)} y={r2(top.y - 50)} width={pw} height="20" rx="10" fill="rgba(255,255,255,0.9)" />
            <text x={top.x} y={r2(top.y - 36)} textAnchor="middle" className="scene-pill" fill={T[g.i]}>{daysText(g)}</text>
            <Ghost pts={pts} t={g.t} c={C[g.i]} />
            <circle className="halo" cx={w.p.x} cy={w.p.y} r="8" fill={C[g.i]} />
            <circle className="climber" cx={w.p.x} cy={w.p.y} r="6.5" fill={C[g.i]} stroke="#fff" strokeWidth="2.5" style={{ animationDelay: `${1.4 + g.i * 0.15}s` }} />
          </g>
        );
      })}
      <g transform="translate(166 418)">
        <path d="M0 22 L14 0 L28 22 Z" fill={SC.tent} /><path d="M14 0 L14 22 L20 22 Z" fill="rgba(0,0,0,0.18)" />
        <rect x="-14" y="26" width="56" height="18" rx="9" fill="rgba(255,255,255,0.9)" />
        <text x="14" y="39" textAnchor="middle" className="scene-pill" fill="#142d24">Today</text>
      </g>
    </svg>
  );
}

const MAP = {
  forest: { paper: "#eef0e3", grid: "rgba(36,55,47,0.08)", line: "#8a7a55", ink: "#24372f", water: "#8fb8c9", wood: "#9bbf8f", fill: "rgba(138,122,85,0.05)" },
  citrine: { paper: "#f8eed6", grid: "rgba(90,60,0,0.08)", line: "#a5793a", ink: "#3b2e14", water: "#9cc3d6", wood: "#c7c48a", fill: "rgba(165,121,58,0.05)" },
  glass: { paper: "#0f2a26", grid: "rgba(255,255,255,0.06)", line: "#7fb3a4", ink: "#e9f0ee", water: "#3d7a91", wood: "#2c5a4a", fill: "rgba(127,179,164,0.05)" },
};

/** 2 · Trail map: contour lines round each summit, trails from the trailhead. */
export function MapScene({ goals, theme, sel, onPick }: SceneProps) {
  const MP = MAP[theme], C = GOAL_COLOURS[theme], T = GOAL_TEXT[theme];
  const SUM = [{ x: 274, y: 262 }, { x: 88, y: 168 }, { x: 236, y: 86 }];
  const head = { x: 180, y: 418 };
  const fr = rng(77);
  const forest = Array.from({ length: 40 }, () => ({ x: r2(20 + fr() * 320), y: r2(300 + fr() * 120), r: r2(3 + fr() * 4) }));
  return (
    <svg className="scene" role="img" aria-label={sceneLabel(goals)} viewBox="0 0 360 462">
      <rect width="360" height="462" fill={MP.paper} />
      {Array.from({ length: 10 }, (_, k) => k < 5
        ? <line key={k} x1={72 * (k + 0.5)} y1="0" x2={72 * (k + 0.5)} y2="462" stroke={MP.grid} strokeWidth="0.6" />
        : <line key={k} x1="0" y1={92 * (k - 4.5)} x2="360" y2={92 * (k - 4.5)} stroke={MP.grid} strokeWidth="0.6" />)}
      <path d="M40 380 C40 362 80 356 96 368 S104 398 80 402 S40 396 40 380 Z" fill={MP.water} opacity="0.55" />
      <path d="M0 330 C60 310 90 360 150 350 S250 300 300 330 S350 380 360 372" fill="none" stroke={MP.water} strokeWidth="3" strokeLinecap="round" />
      {forest.map((f, k) => <circle key={k} cx={f.x} cy={f.y} r={f.r} fill={MP.wood} opacity="0.5" />)}
      {goals.map((g) => {
        const s = SUM[g.i], r = rng(seedOf(g.name) + 5), a1 = r() * 6, a2 = r() * 6, rings = 6 + g.i * 2;
        return Array.from({ length: rings }, (_, k0) => {
          const k = k0 + 1, R = 9 + k * 12.5, pts: string[] = [];
          for (let q = 0; q <= 48; q++) { const th = (q / 48) * Math.PI * 2, rr = R * (1 + 0.14 * Math.sin(3 * th + a1) + 0.07 * Math.sin(5 * th + a2 + k * 0.3)); pts.push(`${r2(s.x + rr * Math.cos(th))} ${r2(s.y + rr * Math.sin(th) * 0.86)}`); }
          return <path key={`${g.id}${k}`} className="fade" d={`M${pts.join(" L")} Z`} fill={k === 1 ? MP.fill : "none"} stroke={MP.line} strokeWidth={k % 3 === 0 ? 1.4 : 0.7} opacity={k % 3 === 0 ? 0.75 : 0.45} style={{ animationDelay: `${0.04 * k + g.i * 0.1}s` }} />;
        });
      })}
      {goals.map((g) => {
        const s = SUM[g.i], r = rng(seedOf(g.name) + 3), way: Pt[] = [head], n = 7;
        for (let j = 1; j < n; j++) { const f = j / n; way.push({ x: head.x + (s.x - head.x) * f + (j % 2 ? 1 : -1) * (18 + r() * 10) * (1 - f * 0.5), y: head.y + (s.y + 10 - head.y) * f }); }
        way.push({ x: s.x, y: s.y + 6 });
        const pts = smooth(way), w = cut(pts, g.f), on = sel == null || sel === g.id, lx = Math.max(78, Math.min(282, s.x));
        return (
          <g key={g.id} className="goal" style={{ opacity: on ? 1 : 0.3, cursor: "pointer" }} onClick={() => onPick(g.id)}>
            <path d={dOf(pts)} fill="none" stroke={MP.paper} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
            <path d={dOf(pts)} fill="none" stroke={C[g.i]} strokeWidth="2.2" strokeDasharray="6 5" strokeLinecap="round" strokeLinejoin="round" />
            <path className="trail-walk" pathLength={1} d={dOf(w.pts)} fill="none" stroke={C[g.i]} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: `${0.6 + g.i * 0.15}s` }} />
            {camps(pts).map(({ q, p }) => <path key={q} d={tent(p, 0.9)} fill={q <= g.f ? C[g.i] : MP.paper} stroke={C[g.i]} strokeWidth="1.4" strokeLinejoin="round" />)}
            <path d={`M${s.x} ${s.y - 8} L${s.x + 7} ${s.y + 4} L${s.x - 7} ${s.y + 4} Z`} fill={MP.ink} />
            <text x={lx} y={s.y - 30} textAnchor="middle" className="scene-map-name" fill={MP.ink}>{g.name}</text>
            <text x={lx} y={s.y - 16} textAnchor="middle" className="scene-pill" letterSpacing="0.6" fill={theme === "glass" ? C[g.i] : T[g.i]}>{g.left >= 0 ? `${daysText(g).toUpperCase()} · ${shortDate(g.date).toUpperCase()}` : "REACHED"}</text>
            <Ghost pts={pts} t={g.t} c={C[g.i]} />
            <circle className="halo" cx={w.p.x} cy={w.p.y} r="8" fill={C[g.i]} />
            <circle className="climber" cx={w.p.x} cy={w.p.y} r="6" fill={MP.paper} stroke={C[g.i]} strokeWidth="3" style={{ animationDelay: `${1.5 + g.i * 0.15}s` }} />
          </g>
        );
      })}
      <g transform="translate(166 420)">
        <rect x="-6" y="-6" width="40" height="22" rx="4" fill={MP.ink} />
        <text x="14" y="9" textAnchor="middle" className="scene-pill" fill={MP.paper}>P</text>
        <text x="14" y="32" textAnchor="middle" className="scene-map-small" fill={MP.ink}>Trailhead · today</text>
      </g>
      <g transform="translate(36 40)">
        <circle r="18" fill="none" stroke={MP.ink} strokeWidth="1" />
        <path d="M0 -24 L5 0 L0 6 L-5 0 Z" fill={MP.ink} /><path d="M0 24 L5 0 L0 -6 L-5 0 Z" fill="none" stroke={MP.ink} />
        <text y="-28" textAnchor="middle" className="scene-map-small" fill={MP.ink}>N</text>
      </g>
    </svg>
  );
}

const ASKY = [
  { s1: "#7fb2e0", s2: "#cfe4f4", s3: "#eef6fb", sun: "#ffffff", sunCore: "#ffffff", sunX: 250, sunY: 70, backC: "#9db7cf", light: "#6f8faa", dark: "#55738f", frontC: "#3e5a50", stars: 0 },
  { s1: "#f2b38a", s2: "#f8d9b5", s3: "#fbeedd", sun: "#ffd27a", sunCore: "#fff1c9", sunX: 70, sunY: 120, backC: "#c9a7a0", light: "#8f7f8f", dark: "#6f6276", frontC: "#4e4a3c", stars: 0 },
  { s1: "#1b2440", s2: "#5b4a73", s3: "#e39a8f", sun: "#ffd1c2", sunCore: "#fff0ea", sunX: 268, sunY: 150, backC: "#4d4f74", light: "#9a8aa6", dark: "#6c5f80", frontC: "#262a3e", stars: 12 },
];

/** 3 · Ascent: one mountain per goal, a switchback trail with dated camps. */
export function AscentScene({ g, theme, slot }: { g: Goal; theme: ThemeId; slot: number }) {
  const id = useId().replace(/:/g, "");
  const sk = ASKY[slot % 3], c = GOAL_COLOURS[theme][slot % 3];
  const m = mountain(165, 352, 290, 400, seedOf(g.name) + 2, 0.34), top = m.top, r = rng(seedOf(g.name));
  const way: Pt[] = [{ x: 150, y: 360 }];
  for (let j = 1; j < 9; j++) { const f = j / 9, y = 352 + (top.y + 12 - 352) * f, half = 84 * (1 - f) * (1 - f * 0.2); way.push({ x: top.x + (j % 2 ? half : -half) * (0.8 + r() * 0.3), y }); }
  way.push({ x: top.x, y: top.y + 6 });
  const pts = smooth(way, 14), w = cut(pts, g.f);
  const setDay = Date.UTC(+g.set.slice(0, 4), +g.set.slice(5, 7) - 1, +g.set.slice(8, 10)), tot = g.total * 864e5;
  const stars = Array.from({ length: sk.stars }, () => ({ x: r2(r() * 330), y: r2(r() * 120), r: r2(0.6 + r() * 0.9), o: r2(0.5 + r() * 0.5), d: `${r2(r() * 3)}s` }));
  const youRight = w.p.x < 230;
  return (
    <svg className="scene" role="img" aria-label={`${g.name}: a trail up a mountain, ${g.worked} of ${g.total} days worked`} viewBox="0 0 330 372">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sk.s1} /><stop offset="0.6" stopColor={sk.s2} /><stop offset="1" stopColor={sk.s3} /></linearGradient>
        <radialGradient id={`${id}g`}><stop offset="0" stopColor={sk.sun} stopOpacity="0.9" /><stop offset="1" stopColor={sk.sun} stopOpacity="0" /></radialGradient>
      </defs>
      <rect width="330" height="372" fill={`url(#${id}s)`} />
      <circle cx={sk.sunX} cy={sk.sunY} r="70" fill={`url(#${id}g)`} />
      <circle cx={sk.sunX} cy={sk.sunY} r="14" fill={sk.sunCore} />
      {stars.map((s, k) => <circle key={k} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity={s.o} className="glint" style={{ animationDelay: s.d }} />)}
      <path d={ridgeLine(seedOf(g.name) + 4, 230, 60, 22, 330, 380)} fill={sk.backC} />
      <g className="mtn">
        <path d={m.body} fill={sk.light} /><path d={m.shade} fill={sk.dark} />
        <path d={m.snow} fill="#fff" opacity="0.95" /><path d={m.snowShade} fill="#dde6ee" opacity="0.9" />
      </g>
      <path d={ridgeLine(seedOf(g.name) + 8, 360, 16, 20, 330, 380)} fill={sk.frontC} />
      <path d={dOf(pts)} fill="none" stroke="#fff" strokeWidth="2" strokeDasharray="1.5 5" strokeLinecap="round" strokeLinejoin="round" opacity="0.9" />
      <path className="trail-walk" pathLength={1} d={dOf(w.pts)} fill="none" stroke={c} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" style={{ animationDelay: "0.6s" }} />
      {camps(pts).map(({ q, p }) => {
        const onRight = p.x < 165, label = `Camp ${Math.round(q * 4)} · ${shortDate(new Date(setDay + tot * q).toISOString().slice(0, 10))}`;
        return (
          <g key={q}>
            <path d={tent(p, 1.1)} fill={q <= g.f ? c : "rgba(255,255,255,0.35)"} stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
            <rect x={r2(onRight ? p.x + 12 : p.x - 92)} y={r2(p.y - 9)} width="78" height="18" rx="9" fill="rgba(0,0,0,0.35)" />
            <text x={r2(onRight ? p.x + 51 : p.x - 53)} y={r2(p.y + 4)} textAnchor="middle" className="scene-camp" fill="#fff">{label}</text>
          </g>
        );
      })}
      <line x1={top.x} y1={top.y} x2={top.x} y2={top.y - 26} stroke="#fff" strokeWidth="1.6" />
      <path className="flag2" d={`M${top.x} ${r2(top.y - 26)} L${r2(top.x + 18)} ${r2(top.y - 20)} L${top.x} ${r2(top.y - 14)} Z`} fill={c} />
      <Ghost pts={pts} t={g.t} c="#fff" />
      <circle className="halo" cx={w.p.x} cy={w.p.y} r="9" fill={c} />
      <circle className="climber" cx={w.p.x} cy={w.p.y} r="7" fill={c} stroke="#fff" strokeWidth="2.5" style={{ animationDelay: "1.6s" }} />
      <rect x={r2(youRight ? w.p.x + 12 : w.p.x - 70)} y={r2(w.p.y - 10)} width="58" height="20" rx="10" fill="#fff" />
      <text x={r2(youRight ? w.p.x + 41 : w.p.x - 41)} y={r2(w.p.y + 4)} textAnchor="middle" className="scene-pill" fill="#142d24">You</text>
    </svg>
  );
}

/** Where the calendar is on the trail: a hollow dot to stay ahead of. */
function Ghost({ pts, t, c }: { pts: Pt[]; t: number; c: string }) {
  const p = cut(pts, t).p;
  return <circle cx={p.x} cy={p.y} r="5" fill="none" stroke={c} strokeWidth="2" strokeDasharray="2.5 2" opacity="0.9" />;
}
