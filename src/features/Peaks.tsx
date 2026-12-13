import { useState } from "react";
import { update, useData } from "@/domain/store";
import { useClock } from "@/domain/clock";
import { addDays, dayNumber, isDateKey, niceDate, uid, type Peak, type PeakView } from "@/domain/model";
import { AscentScene, GOAL_COLOURS, MapScene, RangeScene, type Goal } from "./PeakScenes";
import type { DateKey } from "@/engines/types";

export function Peaks() {
  const { peaks, settings } = useData();
  const theme = settings.theme, view = settings.peakView;
  const [sel, setSel] = useState<string | null>(null);
  const setView = (v: PeakView) => update((d) => ({ ...d, settings: { ...d.settings, peakView: v } }));
  const { today } = useClock(settings.location?.tz);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [date, setDate] = useState<string>(() => addDays(today, 60));
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const sorted = [...peaks].sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = sorted.filter((p) => p.date >= today);
  const next = upcoming[0];
  const [page, setPage] = useState(0);
  const goalOf = (p: Peak, i = 0): Goal => {
    const total = Math.max(1, dayNumber(p.date) - dayNumber(p.set)), left = dayNumber(p.date) - dayNumber(today);
    const done = Math.max(0, Math.min(total, total - left));
    return { ...p, i, total, left, done, f: Math.max(0.02, Math.min(1, done / total)) };
  };
  // The picture holds three trails: the next three peaks, topped up with the latest reached ones.
  const inScene = [...upcoming, ...sorted.filter((p) => p.date < today).reverse()].slice(0, 3).map((p, i) => goalOf(p, i));
  const colourOf = (p: Peak) => { const g = inScene.find((x) => x.id === p.id); return g ? GOAL_COLOURS[theme][g.i] : "var(--label3)"; };
  const pick = (id: string) => setSel(sel === id ? null : id);
  const remove = (p: Peak) => { update((d) => ({ ...d, peaks: d.peaks.filter((x) => x.id !== p.id) })); if (sel === p.id) setSel(null); };
  const nameOf = (p: Peak, big?: boolean) => editing === p.id ? (
    <input className="field" autoFocus defaultValue={p.name} aria-label="Peak name" maxLength={60}
      onBlur={(e) => { const v = e.target.value.trim(); if (v) update((d) => ({ ...d, peaks: d.peaks.map((x) => (x.id === p.id ? { ...x, name: v } : x)) })); setEditing(null); }}
      onKeyDown={(e) => { if (e.key === "Enter" || e.key === "Escape") (e.target as HTMLInputElement).blur(); }}
      style={{ font: `700 ${big ? 20 : 17}px var(--title)` }} />
  ) : (
    <button type="button" onClick={() => setEditing(p.id)} aria-label={`${p.name}. Rename`} style={{ display: "flex", alignItems: "center", gap: 6, minHeight: big ? 36 : 28, padding: 0, border: 0, background: "none", textAlign: "left", font: `${big ? 700 : 600} ${big ? 22 : 18}px/1.15 var(--title)`, letterSpacing: "-0.01em", maxWidth: "100%" }}>
      <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.name}</span>
      <svg aria-hidden="true" width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="var(--label3)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" style={{ flex: "none" }}><path d="M9.5 2.5l2 2L5 11H3V9z" /></svg>
    </button>
  );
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
      {peaks.length > 0 && (
        <div style={{ padding: "6px 16px 12px" }}>
          <div className="seg" role="group" aria-label="How to draw your peaks">
            {([["range", "Range"], ["map", "Trail map"], ["ascent", "Ascent"]] as const).map(([v, l]) => <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>{l}</button>)}
          </div>
        </div>
      )}
      {peaks.length > 0 && view !== "ascent" && (
        <div className="peaks-split">
          <section className="scene-card rise" aria-label="Your trails">
            {view === "range" ? <RangeScene goals={inScene} theme={theme} sel={sel} onPick={pick} /> : <MapScene goals={inScene} theme={theme} sel={sel} onPick={pick} />}
          </section>
          <div>
            <div className="card rise" role="list" style={{ animationDelay: ".08s" }}>
              {sorted.map((p) => {
                const g = goalOf(p), c = colourOf(p);
                return (
                  <div key={p.id} role="listitem" className="row" style={{ background: sel === p.id ? "var(--fill)" : undefined, transition: "background-color .3s", alignItems: "center" }}>
                    <button type="button" onClick={() => pick(p.id)} aria-pressed={sel === p.id} aria-label={`${p.name}: show its trail`} style={{ flex: "none", width: 36, height: 36, padding: 0, border: 0, background: "none" }}>
                      <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="16" fill={c} opacity="0.16" /><path d="M7 25 L15 11 L19 17 L22 13 L28 25 Z" fill={c} /></svg>
                    </button>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {nameOf(p)}
                      <div className="small muted">{niceDate(p.date)} · {g.left >= 0 ? `day ${g.done} of ${g.total}` : "reached"}</div>
                      <div className="bar-track" style={{ marginTop: 6 }}><div className="bar-fill" style={{ width: `${Math.max(3, Math.round(g.f * 100))}%`, background: c }} /></div>
                    </div>
                    <Count g={g} />
                    <button type="button" className="press" onClick={() => remove(p)} aria-label={`Remove ${p.name}`} style={{ width: 32, height: 32, borderRadius: 16, border: 0, background: "var(--fill)", color: "var(--label2)", fontSize: 17, flex: "none" }}>×</button>
                  </div>
                );
              })}
            </div>
            <p className="note">{sorted.length > 3 ? "The picture shows your next three peaks. " : ""}Each trail starts on the day you named the peak, and the marker climbs as the days pass. Tents mark each quarter of the way. Tap a trail or a peak to follow it.</p>
          </div>
        </div>
      )}
      {peaks.length > 0 && view === "ascent" && (
        <>
          <div className="carousel" aria-label="Your peaks" onScroll={(e) => setPage(Math.round(e.currentTarget.scrollLeft / (((e.currentTarget.firstElementChild as HTMLElement | null)?.clientWidth ?? 340) + 14)))}>
            {sorted.map((p, i) => {
              const g = goalOf(p);
              return (
                <article key={p.id} className="peak rise" style={{ animationDelay: `${0.05 + i * 0.06}s` }}>
                  <AscentScene g={g} theme={theme} slot={i} />
                  <div style={{ padding: "12px 16px 10px", display: "flex", alignItems: "flex-end", gap: 12 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      {nameOf(p, true)}
                      <div className="muted" style={{ fontSize: 15 }}>{niceDate(p.date)}</div>
                      <div className="small muted" style={{ marginTop: 2 }}>{g.left >= 0 ? `Day ${g.done} of ${g.total} on the trail` : "Reached"}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <Count g={g} big />
                      <button type="button" className="text-btn press" onClick={() => remove(p)} aria-label={`Remove ${p.name}`} style={{ fontSize: 13, minHeight: 32, color: "var(--label3)" }}>Remove</button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          {sorted.length > 1 && (
            <div aria-hidden="true" style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 6 }}>
              {sorted.map((p, k) => <span key={p.id} style={{ height: 8, width: k === page ? 22 : 8, borderRadius: 4, background: k === page ? "var(--accent)" : "var(--sep)", transition: "width .3s, background-color .3s" }} />)}
            </div>
          )}
        </>
      )}
    </main>
  );
}

function Count({ g, big }: { g: Goal; big?: boolean }) {
  return (
    <div style={{ textAlign: "right", flex: "none" }}>
      <div style={{ font: `700 ${big ? 40 : 28}px/1 var(--title)`, letterSpacing: "-0.03em", fontVariantNumeric: "tabular-nums" }}>{Math.abs(g.left)}</div>
      <div className="small muted" style={{ fontWeight: 600, fontSize: big ? 13 : 11 }}>{g.left === 0 ? "today" : g.left === 1 ? "day to go" : g.left > 0 ? "days to go" : "days ago"}</div>
    </div>
  );
}
