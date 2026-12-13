import { useMemo, useState } from "react";
import { update, useData } from "@/domain/store";
import { useClock } from "@/domain/clock";
import { daySky } from "@/engines/sky";
import { actColour, duration, hm, slotStarts, span, SLEEP_K } from "@/domain/model";
import { Dial } from "@/ui/Dial";
import { Stepper } from "@/ui/Sheet";
import { PlaceSearch } from "@/ui/PlaceSearch";
import { ThemeCards } from "./Settings";
import { TOTAL } from "@/domain/timer";

const noop = () => {};

/** Six short steps: welcome, where you live, sleep, play, look, done. */
export function Onboarding() {
  const d = useData();
  const s = d.settings;
  const [step, setStep] = useState(0);
  const { now, today } = useClock(s.location?.tz);
  const sky = useMemo(() => (s.location ? daySky(today, s.location) : null), [today, s.location]);
  const set = (patch: Partial<typeof s>) => update((x) => ({ ...x, settings: { ...x.settings, ...patch } }));
  const wrap = (v: number) => ((v % 1440) + 1440) % 1440;
  const starts = slotStarts(s);
  const blocked = step === 1 && !s.location;
  const finish = () => set({ onboarded: true });
  const showDial = step >= 1 && step <= 3;
  return (
    <main className="screen" style={{ paddingBottom: 140 }} aria-label="Set up Calm-e">
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "6px 12px 0" }}>
        <button type="button" className="icon-btn press" onClick={() => setStep(Math.max(0, step - 1))} aria-label="Back" style={{ width: 44, height: 44, borderRadius: 22, visibility: step ? "visible" : "hidden" }}>
          <svg aria-hidden="true" width="12" height="18" viewBox="0 0 12 18" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M10 2L3 9l7 7" /></svg>
        </button>
        <div aria-label={`Step ${step + 1} of 6`} role="img" style={{ flex: 1, display: "flex", justifyContent: "center", gap: 6 }}>
          {[0, 1, 2, 3, 4, 5].map((i) => <span key={i} style={{ height: 8, width: i === step ? 22 : 8, borderRadius: 4, background: i <= step ? "var(--accent)" : "var(--sep)", transition: "width .35s cubic-bezier(.32,.72,0,1), background-color .3s" }} />)}
        </div>
        <span style={{ width: 44 }} />
      </div>

      {(step === 0 || showDial) && (
        <div className="plate" style={{ maxWidth: step === 0 ? 300 : 260, margin: "14px auto 0", padding: 8, transition: "max-width .5s" }}>
          <Dial theme={s.theme} sky={step === 0 ? daySky(today, { lat: 47.6062, lon: -122.3321, tz: "America/Los_Angeles" }) : sky} now={now} sleepStart={s.sleepStart} sleepEnd={s.sleepEnd} sleepColour={actColour(s.theme, SLEEP_K)}
            slots={step === 0 || step === 3 ? starts.map((m, i) => ({ m, name: "Session", colour: actColour(s.theme, i % 5), done: false })) : []}
            sel={null} focus={[]} timer={{ left: TOTAL, total: TOTAL, running: false, name: "Calm-e", colour: actColour(s.theme, 0) }} onPick={noop} onToggle={noop} onExplain={noop} />
        </div>
      )}

      <div key={step} className="rise" style={{ padding: "18px 20px 0" }}>
        {step === 0 && (
          <div style={{ textAlign: "center" }}>
            <h1 style={{ margin: 0, font: "700 40px/1.05 var(--title)", letterSpacing: "-0.02em" }}>Calm-e</h1>
            <p className="muted" style={{ margin: "10px 0 0", fontSize: 19, lineHeight: 1.4 }}>Your day as one dial: the sky above you, your sleep, and time for what you love.</p>
            <p className="muted" style={{ margin: "14px 0 0", fontSize: 15 }}>Four questions. Everything stays on this device.</p>
          </div>
        )}
        {step === 1 && (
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
        {step === 2 && (
          <>
            <h1 style={{ margin: 0, font: "700 28px/1.15 var(--title)" }}>When do you sleep?</h1>
            <p className="muted" style={{ margin: "6px 0 14px", fontSize: 15 }}>One unbroken band on the outer ring. Calm-e won’t plan anything inside it.</p>
            <div className="card" style={{ margin: 0 }}>
              <Stepper label="Bedtime" value={hm(s.sleepStart)} onDown={() => set({ sleepStart: wrap(s.sleepStart - 15) })} onUp={() => set({ sleepStart: wrap(s.sleepStart + 15) })} />
              <Stepper label="Wake up" value={hm(s.sleepEnd)} onDown={() => set({ sleepEnd: wrap(s.sleepEnd - 15) })} onUp={() => set({ sleepEnd: wrap(s.sleepEnd + 15) })} />
            </div>
            <p className="muted" style={{ margin: "10px 4px 0", fontSize: 15 }}>{duration(span(s.sleepStart, s.sleepEnd))} of sleep.</p>
          </>
        )}
        {step === 3 && (
          <>
            <h1 style={{ margin: 0, font: "700 28px/1.15 var(--title)" }}>When is your time to play?</h1>
            <p className="muted" style={{ margin: "6px 0 14px", fontSize: 15 }}>Clinic, study, guitar, a run. Calm-e cuts this window into 25-minute sessions with a 5-minute break after each. You choose what each one is for.</p>
            <div className="card" style={{ margin: 0 }}>
              <Stepper label="Starts" value={hm(s.playStart)} onDown={() => set({ playStart: Math.max(0, s.playStart - 30) })} onUp={() => set({ playStart: Math.min(s.playEnd - 30, s.playStart + 30) })} />
              <Stepper label="Ends" value={hm(s.playEnd % 1440)} onDown={() => set({ playEnd: Math.max(s.playStart + 30, s.playEnd - 30) })} onUp={() => set({ playEnd: Math.min(1440, s.playEnd + 30) })} />
            </div>
            <p className="muted" style={{ margin: "10px 4px 0", fontSize: 15 }}>{starts.length} sessions of 25 minutes fit before bedtime.</p>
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
          <div style={{ textAlign: "center", paddingTop: 40 }}>
            <svg className="pop" aria-hidden="true" width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="46" fill="var(--accent)" /><path className="draw" pathLength={1} d="M28 50l13 13 27-29" fill="none" stroke="var(--accent-ink)" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <h1 style={{ margin: "20px 0 0", font: "700 32px/1.1 var(--title)" }}>You’re set</h1>
            <div className="card" style={{ margin: "20px 0 0", textAlign: "left" }}>
              {[["Location", s.location?.name ?? "Not set"], ["Sleep", `${hm(s.sleepStart)}–${hm(s.sleepEnd)}`], ["Play", `${starts.length} sessions`]].map(([k, v]) => <div key={k} className="row"><span style={{ flex: 1 }}>{k}</span><span className="muted" style={{ textAlign: "right" }}>{v}</span></div>)}
            </div>
            <p className="muted" style={{ fontSize: 15, marginTop: 16 }}>Tip: in Safari, tap Share, then Add to Home Screen, to open Calm-e like an app.</p>
          </div>
        )}
      </div>

      <div style={{ position: "fixed", left: 0, right: 0, bottom: 0, padding: "40px 20px calc(env(safe-area-inset-bottom) + 24px)", background: "linear-gradient(to bottom, transparent, var(--edge) 45%)" }}>
        <div style={{ maxWidth: 520, margin: "0 auto" }}>
          <button type="button" className="big-btn press" aria-disabled={blocked} onClick={() => { if (blocked) return; if (step === 5) finish(); else setStep(step + 1); }}>
            {step === 0 ? "Get started" : blocked ? "Choose a place to continue" : step === 5 ? "Open Today" : "Continue"}
          </button>
          {step === 1 && !s.location && <button type="button" className="text-btn" onClick={() => setStep(2)} style={{ display: "block", margin: "6px auto 0", fontSize: 15 }}>Skip for now</button>}
        </div>
      </div>
    </main>
  );
}
