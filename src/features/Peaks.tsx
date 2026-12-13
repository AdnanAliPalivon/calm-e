import { useState } from "react";
import { update, useData } from "@/domain/store";
import { useClock } from "@/domain/clock";
import { addDays, dayNumber, isDateKey, niceDate, uid, type Peak } from "@/domain/model";
import type { DateKey } from "@/engines/types";

const HUES = [
  ["#ffd3a5", "#fd8f7f", "#c9739a", "#8a5a8f", "#4b3a6b"],
  ["#a8d8ff", "#e9f3ff", "#7d9cc4", "#4c6c96", "#22385a"],
  ["#ffe7b3", "#bfe3d6", "#8fbfa6", "#4f8a72", "#24533f"],
  ["#e0c3fc", "#8ec5fc", "#8a7fc0", "#5a4f93", "#2f2a5c"],
];

function ridge(seed: number, base: number, amp: number, peakX: number, peakY: number) {
  let s = seed;
  const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  let d = `M0 148 L0 ${base}`;
  for (let x = 0; x <= 358; x += 22) {
    const toPeak = Math.max(0, 1 - Math.abs(x - peakX) / 120);
    d += ` L${x} ${(base - amp * r() - (base - peakY) * toPeak * toPeak).toFixed(1)}`;
  }
  return `${d} L358 148 Z`;
}

function Art({ p, i }: { p: Peak; i: number }) {
  const seed = [...p.name].reduce((a, c) => a + c.charCodeAt(0), 7) % 233280;
  const h = HUES[i % HUES.length];
  const peakX = 130 + (seed % 140), peakY = 26 + (seed % 18), fy = peakY - 2, d = (n: number) => `${0.06 + i * 0.06 + n * 0.08}s`;
  return (
    <svg role="img" aria-label={`${p.name}: a mountain with a flag on the summit`} viewBox="0 0 358 148">
      <defs><linearGradient id={`sky${p.id}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={h[0]} /><stop offset="1" stopColor={h[1]} /></linearGradient></defs>
      <rect width="358" height="148" fill={`url(#sky${p.id})`} />
      <circle className="pop" cx={peakX > 200 ? 70 : 290} cy="46" r="16" fill="#fff8e6" opacity="0.9" style={{ animationDelay: d(0) }} />
      <path className="ridge" d={ridge(seed + 1, 96, 26, (peakX + 160) % 358, 64)} fill={h[2]} style={{ animationDelay: d(1) }} />
      <path className="ridge" d={ridge(seed + 3, 104, 16, peakX, peakY)} fill={h[3]} style={{ animationDelay: d(2) }} />
      <path className="ridge" d={`M${peakX - 22} ${peakY + 20} L${peakX} ${peakY} L${peakX + 22} ${peakY + 20} L${peakX + 12} ${peakY + 16} L${peakX + 4} ${peakY + 24} L${peakX - 6} ${peakY + 16} Z`} fill="#fff" opacity="0.92" style={{ animationDelay: d(2) }} />
      <path className="ridge" d={ridge(seed + 5, 132, 12, -200, 132)} fill={h[4]} style={{ animationDelay: d(3) }} />
      <path className="flag" d={`M${peakX} ${fy} V${fy - 20} L${peakX + 14} ${fy - 15} L${peakX} ${fy - 10}`} fill="#fff" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" style={{ animationDelay: d(5) }} />
    </svg>
  );
}

export function Peaks() {
  const { peaks, settings } = useData();
  const { today } = useClock(settings.location?.tz);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState<string>(() => addDays(today, 60));
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const sorted = [...peaks].sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = sorted.filter((p) => p.date >= today);
  const next = upcoming[0];
  const add = () => {
    const n = name.trim().slice(0, 60);
    if (!n) { setErr("Give your peak a name."); return; }
    if (!isDateKey(date)) { setErr("Pick a date."); return; }
    update((d) => ({ ...d, peaks: [...d.peaks, { id: uid(), name: n, date: date as DateKey, set: today }] }));
    setName(""); setErr(""); setAdding(false);
  };
  return (
    <main className="screen peaks" aria-labelledby="peaks-title">
      <header className="head rise">
        <div className="grow">
          <p className="kicker">{next ? `Next: ${next.name} in ${dayNumber(next.date) - dayNumber(today)} ${dayNumber(next.date) - dayNumber(today) === 1 ? "day" : "days"}` : "What are you working toward?"}</p>
          <h1 id="peaks-title" className="title">Peaks</h1>
        </div>
        <button type="button" className="icon-btn press" onClick={() => setAdding(!adding)} aria-expanded={adding} aria-label={adding ? "Close" : "Add a peak"} style={{ width: 44, height: 44, borderRadius: 22, background: "var(--accent)", color: "var(--accent-ink)" }}>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" style={{ transition: "transform .35s cubic-bezier(.3,1.4,.5,1)", transform: `rotate(${adding ? 45 : 0}deg)` }}><path d="M8 2v12M2 8h12" /></svg>
        </button>
      </header>
      <div className={adding ? "fold open" : "fold"}><div>
        <div className="card" style={{ padding: 14, margin: "10px 16px 14px" }}>
          <label className="small muted" htmlFor="peak-name">Name</label>
          <input id="peak-name" className="field" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Spring marathon, Mt. Rainier…" maxLength={60} style={{ margin: "4px 0 10px" }} />
          <label className="small muted" htmlFor="peak-date">Date</label>
          <input id="peak-date" className="field" type="date" value={date} min={today} onChange={(e) => setDate(e.target.value)} style={{ margin: "4px 0 12px" }} />
          <p className="small" aria-live="polite" style={{ margin: "0 0 8px", color: "#c2372d", minHeight: 0 }}>{err}</p>
          <button type="button" className="big-btn press" onClick={add}>Add peak</button>
        </div>
      </div></div>
      {peaks.length === 0 && !adding && (
        <div className="card rise" style={{ padding: 20, textAlign: "center" }}>
          <p style={{ margin: 0, font: "600 20px var(--title)" }}>Name your first peak</p>
          <p className="muted" style={{ margin: "6px 0 14px", fontSize: 15 }}>A race, a summit, a first powder day. Calm-e counts the days for you.</p>
          <button type="button" className="pill primary press" onClick={() => setAdding(true)}>Add a peak</button>
        </div>
      )}
      <div className="peaks-grid">
        {sorted.map((p, i) => {
          const left = dayNumber(p.date) - dayNumber(today);
          const spanDays = Math.max(1, dayNumber(p.date) - dayNumber(p.set));
          const pct = Math.max(3, Math.min(100, Math.round(((spanDays - Math.max(0, left)) / spanDays) * 100)));
          return (
            <article key={p.id} className="peak rise" style={{ animationDelay: `${0.06 + i * 0.06}s` }}>
              <Art p={p} i={i} />
              <div style={{ padding: "12px 16px 14px", display: "flex", alignItems: "flex-end", gap: 12 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {editing === p.id ? (
                    <input className="field" autoFocus defaultValue={p.name} aria-label="Peak name" maxLength={60}
                      onBlur={(e) => { const v = e.target.value.trim(); if (v) update((d) => ({ ...d, peaks: d.peaks.map((x) => (x.id === p.id ? { ...x, name: v } : x)) })); setEditing(null); }}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") (e.target as HTMLInputElement).blur(); }}
                      style={{ font: "700 20px var(--title)" }} />
                  ) : (
                    <button type="button" onClick={() => setEditing(p.id)} aria-label={`${p.name}. Rename`} style={{ display: "flex", alignItems: "center", gap: 6, minHeight: 36, padding: 0, border: 0, background: "none", textAlign: "left", font: "700 22px/1.15 var(--title)", letterSpacing: "-0.01em" }}>
                      {p.name}
                      <svg aria-hidden="true" width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--label3)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9.5 2.5l2 2L5 11H3V9z" /></svg>
                    </button>
                  )}
                  <div className="muted" style={{ fontSize: 15 }}>{niceDate(p.date)}</div>
                  <div className="bar-track"><div className="bar-fill" style={{ width: `${pct}%`, background: HUES[i % HUES.length][3] }} /></div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ font: "700 40px/1 var(--title)", letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{Math.abs(left)}</div>
                  <div className="small muted" style={{ fontWeight: 600 }}>{left === 0 ? "today" : left === 1 ? "day to go" : left > 0 ? "days to go" : "days ago"}</div>
                  <button type="button" className="text-btn press" onClick={() => update((d) => ({ ...d, peaks: d.peaks.filter((x) => x.id !== p.id) }))} aria-label={`Remove ${p.name}`} style={{ fontSize: 13, minHeight: 32, color: "var(--label3)" }}>Remove</button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </main>
  );
}
