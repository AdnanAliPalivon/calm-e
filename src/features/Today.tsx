import { useCallback, useEffect, useMemo, useState } from "react";
import { Dial, type DialSlot, type SkyPart } from "@/ui/Dial";
import { Sheet } from "@/ui/Sheet";
import { DayRanges } from "@/ui/DayRanges";
import { daySky } from "@/engines/sky";
import { useClock } from "@/domain/clock";
import { update, useData } from "@/domain/store";
import { TOTAL, useTimer } from "@/domain/timer";
import { actColour, FOCUS, hm, setBeadDone, slotAt, slotStarts, SLEEP_K, uid, type Activity } from "@/domain/model";
import { Guide } from "./Guide";
import { SettingsSheet } from "./Settings";
import { History } from "./History";
import { Todos } from "./Todos";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function Today() {
  const d = useData();
  const s = d.settings, theme = s.theme;
  const { now, today } = useClock(s.location?.tz);
  const sky = useMemo(() => (s.location ? daySky(today, s.location) : null), [today, s.location]);
  const timer = useTimer();
  const [sel, setSel] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<null | "guide" | "settings" | "history">(null);
  const [focusPart, setFocusPart] = useState<SkyPart | null>(null);
  const [draft, setDraft] = useState("");

  const acts = d.acts;
  const actOf = useCallback((id: string | undefined): Activity => acts.find((a) => a.id === id) ?? FOCUS, [acts]);
  const colourOf = (a: Activity) => actColour(theme, a.k);
  const starts = slotStarts(s);
  const doneToday = d.log.filter((p) => p.date === today);
  const doneSlots = new Set(doneToday.map((p) => p.slot));
  const slots: DialSlot[] = starts.map((m) => {
    const a = d.plan[m] ? actOf(d.plan[m]) : null;
    return { m, name: a ? a.name : "Open", colour: a ? colourOf(a) : null, done: doneSlots.has(m) };
  });
  const cur = slotAt(s, now);

  // When idle and untouched, the timer follows the session you are in now.
  useEffect(() => {
    if (timer.running || timer.left !== TOTAL) return;
    const want = cur != null && d.plan[cur] ? d.plan[cur] : "focus";
    if (want !== timer.act || cur !== timer.slot) timer.choose(want, cur);
  }, [cur, d.plan, timer.running, timer.left, timer.act, timer.slot]);

  // Keep a copy of the plan for each day, so history knows what was planned.
  useEffect(() => {
    if (!d.planLog[today] && Object.keys(d.plan).length) update((x) => ({ ...x, planLog: { ...x.planLog, [today]: x.plan } }));
  }, [today, d.plan, d.planLog]);

  const tAct = actOf(timer.act);
  const date = new Date();
  const dateLine = `${DAYS[date.getDay()]}, ${date.getDate()} ${MONTHS[date.getMonth()]}`;

  const assign = (m: number, id: string | null) => {
    update((x) => {
      const plan = { ...x.plan };
      if (id) plan[m] = id; else delete plan[m];
      return { ...x, plan, planLog: { ...x.planLog, [today]: plan } };
    });
    if (m === cur && !timer.running && timer.left === TOTAL) timer.choose(id ?? "focus", m);
  };
  const addAct = () => {
    const name = draft.trim().slice(0, 40);
    if (!name) return;
    const id = uid();
    update((x) => ({ ...x, acts: [...x.acts, { id, name, k: 6 + x.acts.length }] }));
    if (sel != null) assign(sel, id);
    setDraft("");
  };

  const explain = useCallback((p: SkyPart) => { setFocusPart(p); setSheet("guide"); }, []);
  const toggle = useCallback(() => (timer.running ? timer.pause() : timer.start()), [timer]);

  const justDone = timer.finishedAt != null && Date.now() - timer.finishedAt < 10 * 60000;
  const status = sel != null
    ? `${slots.find((x) => x.m === sel)?.name ?? "Open"} · ${hm(sel)}–${hm(sel + 25)}`
    : justDone ? "Session done. Take five minutes away from the screen."
    : !s.location ? "Add your location in Settings to see your sky."
    : sky?.sunrise != null && sky.sunset != null ? `Daylight ${hm(sky.sunrise)}–${hm(sky.sunset)} · tap a bead to plan it`
    : sky?.polar === "night" ? "The sun stays below the horizon today." : "The sun stays up all day today.";

  // sessions by activity
  const groups = acts.map((a) => {
    const planned = starts.filter((m) => d.plan[m] === a.id);
    const done = doneToday.filter((p) => p.act === a.id).length;
    return { a, planned, done };
  }).filter((g) => g.planned.length || g.done);
  const freeDone = doneToday.filter((p) => p.act === "focus").length;

  return (
    <main className="screen wide" aria-labelledby="today-title">
      <header className="head rise">
        <div className="grow">
          <p className="kicker">{dateLine}</p>
          <h1 id="today-title" className="title">Today</h1>
        </div>
        <button type="button" className="pill soft press" onClick={() => { setEditing(!editing); setSel(null); }} aria-expanded={editing} style={{ height: 36, padding: "0 14px", fontSize: 15, background: editing ? "var(--accent)" : undefined, color: editing ? "var(--accent-ink)" : undefined }}>{editing ? "Done" : "Edit"}</button>
        <button type="button" className="icon-btn press" onClick={() => setSheet("settings")} aria-label="Settings">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" /></svg>
        </button>
        <button type="button" className="icon-btn press" onClick={() => setSheet("history")} aria-label="Play history">
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 15V9M9 19V5M15 15v-4M21 19V8" /></svg>
        </button>
      </header>

      <div className="col">
        <section className="plate rise" style={{ animationDelay: ".06s" }} aria-label="Your day">
          <button type="button" className="q press" onClick={() => explain("day")} aria-label="What the dial shows">?</button>
          <Dial
            theme={theme}
            sky={sky}
            now={now}
            sleepStart={s.sleepStart}
            sleepEnd={s.sleepEnd}
            sleepColour={actColour(theme, SLEEP_K)}
            slots={slots}
            sel={sel}
            focus={doneToday.map((p) => ({ at: p.at, colour: colourOf(actOf(p.act)) }))}
            timer={{ left: timer.left, total: TOTAL, running: timer.running, name: tAct.name, colour: colourOf(tAct) }}
            onPick={(m) => { setSel(sel === m ? null : m); setEditing(false); }}
            onToggle={toggle}
            onExplain={explain}
          />
          <div className="controls">
            <button type="button" className="round press" onClick={timer.reset} aria-label="Reset timer">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4h4" /></svg>
            </button>
            <button type="button" className="go press" onClick={toggle}>{timer.running ? "Pause" : timer.left < TOTAL ? "Resume" : `Start ${tAct.name}`}</button>
          </div>
          <p className="status" aria-live="polite">{status}</p>

          <div className={sel != null ? "fold open" : "fold"}>
            <div>
              <div style={{ padding: "12px 16px 2px" }}>
                <p className="small" style={{ margin: "0 0 8px", fontWeight: 600, color: "#4a5a51" }}>{sel != null ? `What is ${hm(sel)}–${hm(sel + 25)} for?` : ""}</p>
                <div className="chips" role="group" aria-label="Activity for this session">
                  {acts.map((a) => (
                    <button key={a.id} type="button" className="chip press" aria-pressed={sel != null && d.plan[sel] === a.id} onClick={() => sel != null && assign(sel, d.plan[sel] === a.id ? null : a.id)} style={{ display: "flex", alignItems: "center", gap: 8, color: "#142d24", background: sel != null && d.plan[sel] === a.id ? "rgba(20,45,36,0.14)" : "rgba(20,45,36,0.06)" }}>
                      <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: colourOf(a) }} />{a.name}
                    </button>
                  ))}
                  <button type="button" className="chip press" aria-pressed={sel != null && !d.plan[sel]} onClick={() => sel != null && assign(sel, null)} style={{ color: "#142d24", background: "rgba(20,45,36,0.06)" }}>Leave open</button>
                </div>
                {sel != null && d.plan[sel] && (
                  <button type="button" className="pill press" aria-pressed={doneSlots.has(sel)} onClick={() => update((x) => setBeadDone(x, today, sel, d.plan[sel], !doneSlots.has(sel)))}
                    style={{ marginTop: 10, width: "100%", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: doneSlots.has(sel) ? colourOf(actOf(d.plan[sel])) : "rgba(20,45,36,0.08)", color: doneSlots.has(sel) ? "#fff" : "#142d24" }}>
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
                    {doneSlots.has(sel) ? "Done · tap to undo" : "Mark as done"}
                  </button>
                )}
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <input className="field" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addAct()} placeholder="New activity, like Spanish" aria-label="New activity" maxLength={40} style={{ background: "rgba(20,45,36,0.06)", color: "#142d24" }} />
                  <button type="button" className="pill press" onClick={addAct} style={{ background: "#142d24", color: "#f6f3ea" }}>Add</button>
                </div>
              </div>
            </div>
          </div>

          <div className={editing ? "fold open" : "fold"}>
            <div>
              <div style={{ margin: "12px 12px 0", borderRadius: 16, background: "rgba(255,255,255,0.6)", color: "#142d24" }}>
                <DayRanges s={s} theme={theme} onChange={(patch) => update((x) => ({ ...x, settings: { ...x.settings, ...patch } }))} />
              </div>
            </div>
          </div>
        </section>
      </div>

      <div className="col side">
        <h2 className="section-label">Sessions · {doneToday.length} done of {starts.filter((m) => d.plan[m]).length} planned</h2>
        <div className="card rise" style={{ animationDelay: ".12s" }}>
          {groups.length === 0 && freeDone === 0 && <p className="row muted" style={{ margin: 0, fontSize: 15 }}>Nothing planned yet. Tap a bead on the ring to give a session a purpose.</p>}
          {groups.map(({ a, planned, done }) => (
            <div key={a.id} className="row">
              <span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 8, background: colourOf(a), flex: "none" }} />
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block" }}>{a.name}</span>
                <span className="small muted">{planned.length ? `${planned.length} × 25 min · from ${hm(planned[0])}` : "Unplanned"}</span>
              </span>
              <span className="small muted" style={{ fontVariantNumeric: "tabular-nums" }}>{done}/{planned.length || done}</span>
            </div>
          ))}
          {freeDone > 0 && (
            <div className="row"><span aria-hidden="true" style={{ width: 26, height: 26, borderRadius: 8, border: "2px solid var(--label3)", flex: "none" }} /><span style={{ flex: 1 }}>Focus</span><span className="small muted">{freeDone} done</span></div>
          )}
        </div>
        <h2 className="section-label">To-do</h2>
        <Todos />
      </div>

      <Sheet open={sheet === "guide"} title="The dial" onClose={() => setSheet(null)}>
        <Guide sky={sky} place={s.location?.name ?? null} focus={focusPart} theme={theme} sleep={[s.sleepStart, s.sleepEnd]} now={now} actColour={colourOf(tAct)} />
      </Sheet>
      <Sheet open={sheet === "settings"} title="Settings" onClose={() => setSheet(null)}>
        <SettingsSheet onGuide={() => { setFocusPart(null); setSheet("guide"); }} onEdit={() => { setSheet(null); setEditing(true); }} />
      </Sheet>
      <Sheet open={sheet === "history"} title="Play history" onClose={() => setSheet(null)}>
        <History today={today} theme={theme} />
      </Sheet>
    </main>
  );
}
