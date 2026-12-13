import { useState } from "react";
import { update, useData } from "@/domain/store";
import { useClock } from "@/domain/clock";
import { actColour, addDays, dayNumber, isDateKey, niceDate, uid, workedDays, type Peak, type PeakView } from "@/domain/model";
import { Sheet } from "@/ui/Sheet";
import { AscentScene, GOAL_COLOURS, MapScene, RangeScene, type Goal } from "./PeakScenes";
import type { DateKey } from "@/engines/types";

export function Peaks() {
  const data = useData();
  const { peaks, settings, acts } = data;
  const [opts, setOpts] = useState(false);
  const [linkAct, setLinkAct] = useState<string | null>(null);
  const [dating, setDating] = useState<string | null>(null);
  const dp = peaks.find((p) => p.id === dating) ?? null;
  const patch = (id: string, f: Partial<Peak>) => update((d) => ({ ...d, peaks: d.peaks.map((x) => (x.id === id ? { ...x, ...f } : x)) }));
  const dateBtn = (p: Peak, big?: boolean) => (
    <button type="button" className="date-btn press" onClick={() => setDating(p.id)} aria-label={`${p.name}: ${niceDate(p.date)}. Change dates`} style={{ fontSize: big ? 15 : 13 }}>
      {niceDate(p.date)}
      <svg aria-hidden="true" width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><rect x="1.5" y="2.5" width="11" height="10" rx="2" /><path d="M1.5 6h11M4.5 1v3M9.5 1v3" /></svg>
    </button>
  );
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
    const gone = Math.max(0, Math.min(total, total - left));
    const worked = [...workedDays(data, p)].filter((k) => k >= p.set && k <= p.date).length;
    return { ...p, i, total, left, done: gone, worked, f: Math.max(0.02, Math.min(1, worked / total)), t: gone / total };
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
  const workedToday = (p: Peak) => workedDays(data, p).has(today);
  const tickToday = (p: Peak) => update((d) => ({ ...d, peaks: d.peaks.map((x) => (x.id === p.id ? { ...x, days: x.days.includes(today) ? x.days.filter((k) => k !== today) : [...x.days, today] } : x)) }));
  const viaAct = (p: Peak) => !!p.act && data.log.some((x) => x.act === p.act && x.date === today);
  const todayBtn = (p: Peak, wide?: boolean) => {
    const on = workedToday(p), locked = viaAct(p);
    return (
      <button type="button" className="worked press" aria-pressed={on} disabled={locked} onClick={() => tickToday(p)} style={{ width: wide ? "100%" : undefined }}
        aria-label={`Worked on ${p.name} today`}>
        <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
        {on ? (locked ? `Done today · ${acts.find((a) => a.id === p.act)?.name ?? ""}` : "Worked on it today") : "Worked on it today?"}
      </button>
    );
  };
  const add = () => {
    const n = name.trim().slice(0, 60);
    if (!n) { setErr("Give your peak a name."); return; }
    if (!isDateKey(date)) { setErr("Pick a date."); return; }
    update((d) => ({ ...d, peaks: [...d.peaks, { id: uid(), name: n, date: date as DateKey, set: today, days: [], act: linkAct }] }));
    setName(""); setErr(""); setAdding(false); setLinkAct(null);
  };
  return (
    <main className="screen peaks" aria-labelledby="peaks-title">
      <header className="head rise">
        <div className="grow">
          <p className="kicker">{next ? `Next: ${next.name} in ${dayNumber(next.date) - dayNumber(today)} ${dayNumber(next.date) - dayNumber(today) === 1 ? "day" : "days"}` : "What are you working toward?"}</p>
          <h1 id="peaks-title" className="title">Peaks</h1>
        </div>
        <button type="button" className="icon-btn press" onClick={() => setOpts(true)} aria-label="Peaks settings" style={{ width: 44, height: 44, borderRadius: 22 }}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 7h10M18 7h2M4 17h4M12 17h8" /><circle cx="16" cy="7" r="2.2" /><circle cx="10" cy="17" r="2.2" /></svg>
        </button>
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
          <p className="small muted" style={{ margin: "0 0 6px" }}>Counts as a day of work when you finish a bead of…</p>
          <div className="chips" role="group" aria-label="Linked activity" style={{ marginBottom: 12 }}>
            <button type="button" className="chip press" aria-pressed={linkAct == null} onClick={() => setLinkAct(null)}>Only when I tick it</button>
            {acts.map((a) => <button key={a.id} type="button" className="chip press" aria-pressed={linkAct === a.id} onClick={() => setLinkAct(a.id)} style={{ display: "flex", alignItems: "center", gap: 6 }}><span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 5, background: actColour(theme, a.k) }} />{a.name}</button>)}
          </div>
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
                      <div className="small muted">{dateBtn(p)} · {g.worked} {g.worked === 1 ? "day" : "days"} worked of {g.total}</div>
                      <div className="bar-track" style={{ marginTop: 6, position: "relative", overflow: "visible" }}><div className="bar-fill" style={{ width: `${Math.max(3, Math.round(g.f * 100))}%`, background: c }} /><span className="bar-now" style={{ left: `${Math.round(g.t * 100)}%` }} title="Where the calendar is" /></div>
                      <div style={{ marginTop: 8 }}>{todayBtn(p)}</div>
                    </div>
                    <Count g={g} />
                    <button type="button" className="press" onClick={() => remove(p)} aria-label={`Remove ${p.name}`} style={{ width: 32, height: 32, borderRadius: 16, border: 0, background: "var(--fill)", color: "var(--label2)", fontSize: 17, flex: "none" }}>×</button>
                  </div>
                );
              })}
            </div>
            <p className="note">{sorted.length > 3 ? "The picture shows your next three peaks. " : ""}You climb one step for each day you work toward a peak: tick it here, or link an activity so its finished beads count. The hollow dot shows where the calendar is; stay ahead of it. Tents mark each quarter of the way.</p>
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
                      <div className="muted">{dateBtn(p, true)}</div>
                      <div className="small muted" style={{ marginTop: 2 }}>{g.worked} {g.worked === 1 ? "day" : "days"} worked · {g.left >= 0 ? `day ${g.done} of ${g.total}` : "reached"}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <Count g={g} big />
                      <button type="button" className="text-btn press" onClick={() => remove(p)} aria-label={`Remove ${p.name}`} style={{ fontSize: 13, minHeight: 32, color: "var(--label3)" }}>Remove</button>
                    </div>
                  </div>
                  <div style={{ padding: "0 16px 14px" }}>{todayBtn(p, true)}</div>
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
      <Sheet open={dp != null} title="Change dates" onClose={() => setDating(null)}>
        {dp && (
          <div style={{ padding: "8px 16px 0" }}>
            <p style={{ margin: "4px 4px 12px", font: "600 20px var(--title)" }}>{dp.name}</p>
            <div className="card" style={{ margin: 0 }}>
              <label className="row" style={{ gap: 12 }}>
                <span style={{ flex: 1 }}>Started<span className="small muted" style={{ display: "block" }}>The foot of the trail</span></span>
                <input className="field" type="date" aria-label="Start date" value={dp.set} max={dp.date} onChange={(e) => isDateKey(e.target.value) && e.target.value <= dp.date && patch(dp.id, { set: e.target.value as DateKey })} style={{ width: "auto" }} />
              </label>
              <label className="row" style={{ gap: 12 }}>
                <span style={{ flex: 1 }}>Peak day<span className="small muted" style={{ display: "block" }}>The race, summit or trip</span></span>
                <input className="field" type="date" aria-label="Peak date" value={dp.date} min={dp.set} onChange={(e) => isDateKey(e.target.value) && e.target.value >= dp.set && patch(dp.id, { date: e.target.value as DateKey })} style={{ width: "auto" }} />
              </label>
            </div>
            <p className="small muted" style={{ margin: "10px 4px 12px" }}>{(() => { const g = goalOf(dp); return `${g.total} days on the trail · ${g.worked} worked so far.`; })()}</p>
            <h3 className="section-label" style={{ margin: "6px 4px 8px" }}>Counts as a day of work when you finish a bead of</h3>
            <div className="chips" role="group" aria-label="Linked activity">
              <button type="button" className="chip press" aria-pressed={dp.act == null} onClick={() => patch(dp.id, { act: null })}>Only when I tick it</button>
              {acts.map((a) => <button key={a.id} type="button" className="chip press" aria-pressed={dp.act === a.id} onClick={() => patch(dp.id, { act: a.id })} style={{ display: "flex", alignItems: "center", gap: 6 }}><span aria-hidden="true" style={{ width: 9, height: 9, borderRadius: 5, background: actColour(theme, a.k) }} />{a.name}</button>)}
            </div>
          </div>
        )}
      </Sheet>
      <Sheet open={opts} title="Peaks" onClose={() => setOpts(false)}>
        <div style={{ padding: "8px 16px 0" }}>
          <h3 className="section-label" style={{ margin: "6px 4px 8px" }}>Draw my peaks as</h3>
          <div className="card" role="radiogroup" aria-label="Draw my peaks as" style={{ margin: 0 }}>
            {([["range", "Range", "One landscape, a trail to each summit."], ["map", "Trail map", "Contour lines and trails, like a hiking map."], ["ascent", "Ascent", "One mountain per peak; swipe between them."]] as const).map(([v, l, t]) => (
              <button key={v} type="button" role="radio" aria-checked={view === v} className="row press" onClick={() => setView(v)} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
                <span style={{ flex: 1 }}><span style={{ display: "block", fontWeight: 600 }}>{l}</span><span className="small muted">{t}</span></span>
                <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: 11, border: `2px solid ${view === v ? "var(--accent)" : "var(--sep)"}`, display: "grid", placeItems: "center" }}>{view === v && <span style={{ width: 12, height: 12, borderRadius: 6, background: "var(--accent)" }} />}</span>
              </button>
            ))}
          </div>
        </div>
      </Sheet>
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
