import { useMemo, useRef, useState } from "react";
import { restoreFile } from "@/domain/backup";
import { update, useData, useLock } from "@/domain/store";
import { LockSetup } from "./Lock";
import { useClock } from "@/domain/clock";
import { daySky } from "@/engines/sky";
import { actColour, duration, greeting, hm, PART, playLen, playSlots, sleepLen, SLEEP_K, workLen } from "@/domain/model";
import { Dial } from "@/ui/Dial";
import { DayBudget } from "@/ui/DayBudget";
import { PlaceSearch } from "@/ui/PlaceSearch";
import { ThemeCards } from "./Settings";
import { TOTAL } from "@/domain/timer";

const noop = () => {};

/** Seven short steps: welcome, your name, where you live, your day, look, passcode, done. */
export function Onboarding() {
  const d = useData();
  const s = d.settings;
  const [step, setStep] = useState(0);
  const file = useRef<HTMLInputElement>(null);
  const [restoreErr, setRestoreErr] = useState("");
  const lk = useLock();
  const { now, today } = useClock(s.location?.tz);
  const sky = useMemo(() => (s.location ? daySky(today, s.location) : null), [today, s.location]);
  const set = (patch: Partial<typeof s>) => update((x) => ({ ...x, settings: { ...x.settings, ...patch } }));
  const starts = playSlots(s);
  const blocked = (step === 2 && !s.location) || (step === 1 && !s.name.trim());
  const finish = () => { set({ onboarded: true, name: s.name.trim() }); window.scrollTo({ top: 0 }); };
  const showDial = step >= 2 && step <= 3;
  return (
    <main className="screen" style={{ paddingBottom: 140 }} aria-label="Set up Calm-e">
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 12px 0" }}>
        <button type="button" className="icon-btn press" onClick={() => setStep(Math.max(0, step - 1))} aria-label="Back" style={{ width: 44, height: 44, borderRadius: 22, visibility: step ? "visible" : "hidden" }}>
          <svg aria-hidden="true" width="12" height="18" viewBox="0 0 12 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2L3 9l7 7" /></svg>
        </button>
        <div aria-label={`Step ${step + 1} of 7`} role="img" style={{ flex: 1, display: "flex", justifyContent: "center", gap: 6 }}>
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <span key={i} style={{ height: 8, width: i === step ? 22 : 8, borderRadius: 4, background: i <= step ? "var(--accent)" : "var(--sep)", transition: "width .35s cubic-bezier(.32,.72,0,1), background-color .3s" }} />)}
        </div>
        <span style={{ width: 44 }} />
      </div>

      {(step === 0 || showDial) && (
        <div className="plate" style={{ maxWidth: step === 0 ? 300 : 260, margin: "14px auto 0", padding: 8, transition: "max-width .5s" }}>
          <Dial theme={s.theme} sky={step === 0 ? daySky(today, { lat: 47.6062, lon: -122.3321, tz: "America/Los_Angeles" }) : sky} now={now} sleepStart={s.sleepStart} sleepEnd={s.sleepEnd} breaks={s.breaks} sleepColour={actColour(s.theme, SLEEP_K)}
            slots={step === 0 || step === 3 ? starts.map((m, i) => ({ m, name: "Session", colour: actColour(s.theme, i % 5), state: null })) : []}
            work={{ from: s.workStart, to: s.playStart, colour: PART[s.theme].work, band: true }} glow={s.glow} moon={null} sunAlt={null}
            sel={null} focus={[]} timer={{ left: TOTAL, total: TOTAL, running: false, name: "Calm-e", colour: actColour(s.theme, 0) }} onPick={noop} onToggle={noop} />
        </div>
      )}

      <div key={step} className="rise" style={{ padding: "18px 20px 150px" }}>
        {step === 0 && (
          <div style={{ textAlign: "center" }}>
            <h1 style={{ margin: 0, font: "700 40px/1.05 var(--title)", letterSpacing: "-0.02em" }}>Calm-e</h1>
            <p className="muted" style={{ margin: "10px 0 0", fontSize: 19, lineHeight: 1.4 }}>Your day as one dial: the sky above you, your sleep, and time for what you love.</p>
            <p className="muted" style={{ margin: "14px 0 0", fontSize: 15 }}>Four short questions. Everything stays on this device.</p>
            <input ref={file} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={async (e) => {
              const f = e.target.files?.[0]; e.target.value = "";
              if (!f) return;
              try { await restoreFile(f); } catch { setRestoreErr("That file isn’t a Calm-e backup."); }
            }} />
            {restoreErr && <p role="alert" style={{ color: "#c2372d", fontSize: 15, margin: "6px 0 0" }}>{restoreErr}</p>}
          </div>
        )}
        {step === 1 && (
          <>
            <h1 style={{ margin: 0, font: "700 28px/1.15 var(--title)" }}>What should I call you?</h1>
            <p className="muted" style={{ margin: "6px 0 14px", fontSize: 15 }}>Calm-e greets you by name. It stays on this device.</p>
            <input className="field" autoFocus value={s.name} onChange={(e) => set({ name: e.target.value.slice(0, 40) })} onKeyDown={(e) => { if (e.key === "Enter" && s.name.trim()) setStep(2); }} placeholder="Your first name" aria-label="Your name" autoComplete="given-name" style={{ height: 54, fontSize: 20 }} />
            {s.name.trim() && <p className="pop" style={{ margin: "14px 4px 0", font: "600 22px var(--title)" }}>{greeting(new Date().getHours(), s.name.trim())}.</p>}
          </>
        )}
        {step === 2 && (
          <>
            <h1 style={{ margin: 0, font: "700 28px/1.15 var(--title)" }}>Where do you live?</h1>
            <p className="muted" style={{ margin: "6px 0 12px", fontSize: 15 }}>Calm-e uses it to paint your sky: when the sun rises and sets, and how long twilight lasts. It never leaves this device.</p>
            {s.location && sky && (
              <p className="card pop" style={{ margin: "0 0 12px", padding: "10px 14px", fontSize: 15 }}>
                <strong>{s.location.name}</strong><br />
                <span className="muted">{sky.sunrise != null && sky.sunset != null ? `Sunrise ${hm(sky.sunrise)} · sunset ${hm(sky.sunset)} · ${duration(sky.dayLength)} of daylight` : sky.polar === "night" ? "The sun stays down today." : "The sun stays up today."}</span>
              </p>
            )}
            <PlaceSearch value={s.location} onPick={(location) => set({ location })} />
          </>
        )}
        {step === 3 && (
          <>
            <h1 style={{ margin: 0, font: "700 28px/1.15 var(--title)" }}>Your 24 hours</h1>
            <p className="muted" style={{ margin: "6px 0 14px", fontSize: 15 }}>Sleep, work and play share one day. Give time to one and it comes from the next. Play is cut into 25-minute beads.</p>
            <div className="card" style={{ margin: 0 }}><DayBudget s={s} theme={s.theme} onChange={(next) => update((x) => ({ ...x, settings: next }))} /></div>
          </>
        )}
        {step === 4 && (
          <>
            <h1 style={{ margin: 0, font: "700 28px/1.15 var(--title)" }}>Pick a look</h1>
            <p className="muted" style={{ margin: "6px 0 16px", fontSize: 15 }}>You can change it any time in Settings.</p>
            <ThemeCards wide value={s.theme} onPick={(theme) => set({ theme })} />
          </>
        )}
        {step === 5 && (
          <>
            <h1 style={{ margin: 0, font: "700 28px/1.15 var(--title)" }}>Lock your journal</h1>
            <p className="muted" style={{ margin: "6px 0 0", fontSize: 15 }}>A 4-digit passcode keeps your pages private. You can also do this later in Settings.</p>
            <LockSetup onDone={() => setStep(6)} onCancel={() => setStep(6)} />
          </>
        )}
        {step === 6 && (
          <div style={{ textAlign: "center", paddingTop: 40 }}>
            <svg className="pop" aria-hidden="true" width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="46" fill="var(--accent)" /><path className="draw" pathLength={1} d="M28 50l13 13 27-29" fill="none" stroke="var(--accent-ink)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <h1 style={{ margin: "20px 0 0", font: "700 32px/1.1 var(--title)" }}>You’re set, {s.name.trim()}</h1>
            <div className="card" style={{ margin: "20px 0 0", textAlign: "left" }}>
              {[["Name", s.name.trim()], ["Passcode", lk.state === "open" ? "On" : "Off"], ["Location", s.location?.name ?? "Not set"], ["Sleep", `${hm(s.sleepStart)}–${hm(s.sleepEnd)} · ${duration(sleepLen(s))}`], ["Work", `${hm(s.workStart)}–${hm(s.playStart)} · ${duration(workLen(s))}`], ["Play", `${duration(playLen(s))} · ${starts.length} beads`]].map(([k, v]) => <div key={k} className="row"><span style={{ flex: 1 }}>{k}</span><span className="muted" style={{ textAlign: "right" }}>{v}</span></div>)}
            </div>
            <p className="muted" style={{ fontSize: 15, marginTop: 16 }}>Tip: in Safari, tap Share, then Add to Home Screen, to open Calm-e like an app.</p>
          </div>
        )}
      </div>

      <div hidden={step === 5} style={{ position: "fixed", left: 0, right: 0, bottom: 0, padding: "40px 20px calc(env(safe-area-inset-bottom) + 24px)", background: "linear-gradient(to bottom, transparent, var(--edge) 45%)" }}>
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <button type="button" className="big-btn press" aria-disabled={blocked} onClick={() => { if (blocked) return; if (step === 6) finish(); else setStep(step + 1); }}>
            {step === 0 ? "Get started" : blocked ? (step === 1 ? "Type your name to continue" : "Choose a place to continue") : step === 6 ? "Open Today" : "Continue"}
          </button>
          {step === 0 && <button type="button" className="text-btn press" onClick={() => file.current?.click()} style={{ display: "block", margin: "6px auto 0", fontSize: 15 }}>Moving from another phone?</button>}
          {step === 2 && !s.location && <button type="button" className="text-btn" onClick={() => setStep(3)} style={{ display: "block", margin: "6px auto 0", fontSize: 15 }}>Skip for now</button>}
        </div>
      </div>
    </main>
  );
}
