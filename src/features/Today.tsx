import { useCallback, useEffect, useMemo, useState } from "react";
import { Dial, type Band, type DialSlot } from "@/ui/Dial";
import { Sheet } from "@/ui/Sheet";
import { haptic } from "@/ui/haptic";
import { daySky, moonAltitude, moonLine, moonNow, moonShows, skyTip, sunAltitude } from "@/engines/sky";
import { useClock } from "@/domain/clock";
import { update, useData, useT } from "@/domain/store";
import { PageHead } from "@/ui/PageHead";
import { BackupNudge } from "./BackupNudge";
import { TOTAL, useTimer } from "@/domain/timer";
import { actColour, beadsOn, FOCUS, greeting, hm, netLen, PART, type DayEdges, setBead, slotAt, slotStarts, SLEEP_K, uid, type Activity, type BeadState } from "@/domain/model";
import { Guide } from "./Guide";
import { History } from "./History";
import { Todos } from "./Todos";

const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MISSED = "#d0644f", DONE = "#2f8f5b";

export function Today() {
  const d = useData();
  const s = d.settings, theme = s.theme;
  const { now, today } = useClock(s.location?.tz);
  const sky = useMemo(() => (s.location ? daySky(today, s.location) : null), [today, s.location]);
  // The moon and the sun's height, from the engine, refreshed with the clock.
  const sunAlt = useMemo(() => (s.location ? sunAltitude(new Date(), s.location) : null), [now, s.location]);
  const moon = useMemo(() => ({ ...moonNow(new Date()), m: now }), [now]);
  // Like the real sky: the moon shows only while it is up and the sun is down, on the hand of the clock.
  const moonUp = useMemo(() => (s.location && sunAlt != null ? moonShows(moonAltitude(new Date(), s.location), sunAlt) : false), [now, s.location, sunAlt]);
  const timer = useTimer();
  const [sel, setSel] = useState<number | null>(null);
  const [sheet, setSheet] = useState<null | "guide" | "history">(null);
  const t = useT();
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState<Band | null>(null);
  const onDay = useCallback((e: DayEdges) => update((x) => ({ ...x, settings: { ...x.settings, ...e } })), []);

  const acts = d.acts;
  const actOf = useCallback((id: string | undefined): Activity => acts.find((a) => a.id === id) ?? FOCUS, [acts]);
  const colourOf = (a: Activity) => actColour(theme, a.k);
  const starts = slotStarts(s);
  const beads = beadsOn(d, today, today);
  const stateOf = new Map(beads.map((b) => [b.m, b.state]));
  const slots: DialSlot[] = starts.map((m) => {
    const a = d.plan[m] ? actOf(d.plan[m]) : null;
    return { m, name: a ? a.name : "Open", colour: a ? colourOf(a) : null, state: a ? stateOf.get(m) ?? null : null };
  });
  const cur = slotAt(s, now);
  const doneToday = d.log.filter((p) => p.date === today);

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
  const mark = (m: number, act: string, state: BeadState) => { if (state === "done") haptic(10); update((x) => setBead(x, today, m, act, state)); };

  const toggle = useCallback(() => (timer.running ? timer.pause() : timer.start()), [timer]);
  const justDone = timer.finishedAt != null && Date.now() - timer.finishedAt < 10 * 60000;
  const [flash, setFlash] = useState("");
  useEffect(() => { if (!flash) return; const t = window.setTimeout(() => setFlash(""), 3500); return () => window.clearTimeout(t); }, [flash]);
  // Hold a planned bead to tick it done (hold again to undo); hold an open one to choose what it's for.
  const hold = (m: number) => {
    const act = d.plan[m];
    if (!act) { setSel(m); return; }
    const b = beads.find((x) => x.m === m), done = b?.state === "done";
    mark(m, act, done ? null : "done");
    setFlash(`${actOf(act).name} at ${hm(m)} ${done ? "unmarked" : "marked done"}. Hold again to undo.`);
  };
  // After dark, one line about the moon: up or set, when it next rises or sets, its real phase.
  const night = useMemo(() => (s.location && sunAlt != null && sunAlt < 0 ? moonLine(new Date(), s.location) : ""), [Math.floor(now / 5), s.location, sunAlt != null && sunAlt < 0]);
  const status = editing ? `Drag an end of ${editing} to stretch it, or its middle to move it. Tap the band to cut a break; tap a break to close it. Tap off the ring when done.`
    : flash ? flash : sel != null
    ? `${slots.find((x) => x.m === sel)?.name ?? "Open"} · starts ${hm(sel)}`
    : justDone ? "Session done. Take five minutes away from the screen."
    : !s.location ? "Add your location in Settings to see your sky."
    : sky?.sunrise != null && sky.sunset != null ? `Daylight ${hm(sky.sunrise)}–${hm(sky.sunset)} · slide over the beads to plan`
    : sky?.polar === "night" ? "The sun stays below the horizon today." : "The sun stays up all day today.";

  const nDone = beads.filter((b) => b.state === "done").length, nMissed = beads.filter((b) => b.state === "missed").length;
  const freeDone = doneToday.filter((p) => p.slot == null).length;
  const part = PART[theme];

  return (
    <main className="screen wide" aria-labelledby="today-title">
      <PageHead id="today-title" kicker={dateLine} title={greeting(date.getHours(), s.name, s.greetOwn ? s.greet : "", t)} actions={
        <button type="button" className="icon-btn press" onClick={() => setSheet("history")} aria-label={t("history")}>
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M3 15V9M9 19V5M15 15v-4M21 19V8" /></svg>
        </button>} />
      <BackupNudge />

      <div className="col">
        <section className="plate rise" style={{ animationDelay: ".06s" }} aria-label="Your day">
          <button type="button" className="q press" onClick={() => setSheet("guide")} aria-label="What the dial shows">?</button>
          <Dial
            theme={theme}
            sky={sky}
            now={now}
            sleepStart={s.sleepStart}
            sleepEnd={s.sleepEnd}
            sleepColour={actColour(theme, SLEEP_K)}
            breaks={s.breaks}
            work={{ from: s.workStart, to: s.playStart, colour: part.work, band: !s.workBeads }}
            glow={s.glow}
            moon={moonUp ? moon : null}
            sunAlt={sunAlt}
            slots={slots}
            sel={sel}
            focus={doneToday.map((p) => ({ at: p.at, colour: colourOf(actOf(p.act)) }))}
            timer={{ left: timer.left, total: TOTAL, running: timer.running, name: tAct.name, colour: colourOf(tAct) }}
            onPick={(m) => setSel(sel === m ? null : m)}
            onToggle={toggle}
            onLong={hold}
            onDay={onDay}
            onEdit={setEditing}
            tip={s.location ? (k) => skyTip(k, new Date(), s.location!) : undefined}
          />
          <div className="controls">
            <button type="button" className="round press" onClick={timer.reset} aria-label="Reset timer">
              <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v4h4" /></svg>
            </button>
            <button type="button" className="go press" onClick={toggle}>{timer.running ? t("pause") : timer.left < TOTAL ? t("resume") : `${t("start")} ${tAct.name}`}</button>
          </div>
          <p className="status" aria-live="polite">{status}</p>
          {night && <p className="moon-line">{night}</p>}

          <div className={sel != null ? "fold open" : "fold"}>
            <div>
              <div style={{ padding: "12px 16px 2px" }}>
                <p className="small" style={{ margin: "0 0 8px", fontWeight: 600, color: "#4a5a51" }}>{sel != null ? `What is ${hm(sel)} for?` : ""}</p>
                <div className="chips" role="group" aria-label="Activity for this session">
                  {acts.map((a) => (
                    <button key={a.id} type="button" className="chip press" aria-pressed={sel != null && d.plan[sel] === a.id} onClick={() => sel != null && assign(sel, d.plan[sel] === a.id ? null : a.id)} style={{ display: "flex", alignItems: "center", gap: 8, color: "#142d24", background: sel != null && d.plan[sel] === a.id ? "rgba(20,45,36,0.14)" : "rgba(20,45,36,0.06)" }}>
                      <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: colourOf(a) }} />{a.name}
                    </button>
                  ))}
                  <button type="button" className="chip press" aria-pressed={sel != null && !d.plan[sel]} onClick={() => sel != null && assign(sel, null)} style={{ color: "#142d24", background: "rgba(20,45,36,0.06)" }}>Leave open</button>
                </div>
                <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
                  <input className="field" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addAct()} placeholder="New activity, like Spanish" aria-label="New activity" maxLength={40} style={{ background: "rgba(20,45,36,0.06)", color: "#142d24" }} />
                  <button type="button" className="pill press" onClick={addAct} style={{ background: "#142d24", color: "#f6f3ea" }}>Add</button>
                </div>
              </div>
            </div>
          </div>

        </section>
      </div>

      <div className="col side">
        <h2 className="section-label">{t("sessions")} · {nDone} done{nMissed ? ` · ${nMissed} missed` : ""} of {beads.length}</h2>
        <div className="card rise" style={{ animationDelay: ".12s" }} role="list" aria-label="Today’s planned sessions">
          {beads.length === 0 && <p className="row muted" style={{ margin: 0, fontSize: 15 }}>Nothing planned yet. Slide over the beads on the ring and tap one to give it a purpose.</p>}
          {beads.map((b) => {
            const a = actOf(b.act), c = colourOf(a);
            const bg = b.state === "done" ? `color-mix(in srgb, ${DONE} 12%, transparent)` : b.state === "missed" ? `color-mix(in srgb, ${MISSED} 10%, transparent)` : undefined;
            return (
              <div key={b.m} role="listitem" className="row bead-row" style={{ background: bg }}>
                <span className="bead-time">{hm(b.m)}</span>
                <span aria-hidden="true" className="bead-dot" style={{ background: b.state === "missed" ? "transparent" : c, borderColor: b.state === "missed" ? MISSED : c, opacity: b.state ? 1 : 0.55 }} />
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span style={{ display: "block" }}>{a.name}</span>
                  <span className="small" style={{ color: b.state === "done" ? DONE : b.state === "missed" ? MISSED : "var(--label3)", fontWeight: 600 }}>{b.state === "done" ? "Done" : b.state === "missed" ? "Missed" : "Not marked"}</span>
                </span>
                <span className="marks" role="group" aria-label={`${a.name} at ${hm(b.m)}`}>
                  <button type="button" className="mk press" aria-pressed={b.state === "done"} aria-label="Done" onClick={() => mark(b.m, b.act, b.state === "done" ? null : "done")}
                    style={b.state === "done" ? { background: DONE, color: "#fff", borderColor: DONE } : undefined}>
                    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
                  </button>
                  <button type="button" className="mk press" aria-pressed={b.state === "missed"} aria-label="Missed" onClick={() => mark(b.m, b.act, b.state === "missed" ? null : "missed")}
                    style={b.state === "missed" ? { background: MISSED, color: "#fff", borderColor: MISSED } : undefined}>
                    <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M4 4l8 8M12 4l-8 8" /></svg>
                  </button>
                </span>
              </div>
            );
          })}
          {freeDone > 0 && (
            <div className="row"><span className="bead-time" /><span aria-hidden="true" className="bead-dot" style={{ borderColor: "var(--label3)" }} /><span style={{ flex: 1 }}>Unplanned focus</span><span className="small muted">{freeDone} done</span></div>
          )}
        </div>
        <h2 className="section-label">{t("todo")}</h2>
        <Todos />
      </div>

      <Sheet open={sheet === "guide"} title="The dial" onClose={() => setSheet(null)}>
        <Guide sky={sky} place={s.location?.name ?? null} now={now} sleep={[s.sleepStart, s.sleepEnd]} work={[s.workStart, s.playStart]} play={[s.playStart, s.sleepStart]} net={{ sleep: netLen(s, "sleep"), work: netLen(s, "work") }}
          colours={{ ...part, act: colourOf(tAct) }} moon={moon} />
      </Sheet>
      <Sheet open={sheet === "history"} title={t("history")} onClose={() => setSheet(null)}>
        <History today={today} theme={theme} />
      </Sheet>
    </main>
  );
}
