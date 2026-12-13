import { useEffect, useRef, useState } from "react";
import { disableLock, eraseAll, enableLock, lockNow, setNewPin, unlockAnswer, unlockPin, useLock, waitLeft } from "@/domain/store";

export const QUESTIONS = [
  "What was the name of your first school?",
  "In which town did you grow up?",
  "What was the first mountain you climbed?",
  "What is your oldest friend’s first name?",
];

/** Four dots and a number pad. Typing on a keyboard works too. */
export function PinPad({ title, note, error, busy, onDone }: { title: string; note?: string; error?: string; busy?: boolean; onDone: (pin: string) => void }) {
  const [pin, setPin] = useState("");
  const cur = useRef("");
  const [shake, setShake] = useState(0);
  useEffect(() => { if (error) { cur.current = ""; setPin(""); setShake((x) => x + 1); } }, [error]);
  // The fourth digit hands the passcode on at once, so quick typing is never lost.
  const press = (k: string) => {
    if (busy) return;
    const n = k === "del" ? cur.current.slice(0, -1) : cur.current.length < 4 ? cur.current + k : cur.current;
    if (n.length === 4) { cur.current = ""; setPin(""); onDone(n); return; }
    cur.current = n;
    setPin(n);
  };
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") press("del");
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  });
  return (
    <div className="pin">
      <h1 className="pin-title">{title}</h1>
      {note && <p className="pin-note">{note}</p>}
      <div key={shake} className={error ? "pin-dots shake" : "pin-dots"} role="img" aria-label={`${pin.length} of 4 digits entered`}>
        {[0, 1, 2, 3].map((i) => <span key={i} data-on={i < pin.length} />)}
      </div>
      <p className="pin-error" aria-live="assertive">{busy ? "Checking…" : error ?? ""}</p>
      <div className="pin-pad">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "del"].map((k, i) => k === "" ? <span key={i} /> : (
          <button key={i} type="button" className="press" onClick={() => press(k)} aria-label={k === "del" ? "Delete" : k} disabled={busy}>
            {k === "del" ? <svg aria-hidden="true" width="26" height="20" viewBox="0 0 26 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round"><path d="M8 1h16v18H8L1 10z" /><path d="M12 6l8 8M20 6l-8 8" /></svg> : k}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Choose a passcode twice. */
export function NewPin({ title, onSet }: { title: string; onSet: (pin: string) => void }) {
  const [first, setFirst] = useState<string | null>(null);
  const [err, setErr] = useState<string>();
  return first == null
    ? <PinPad key="a" title={title} note="Four digits you’ll remember." error={err} onDone={(p) => { setErr(undefined); setFirst(p); }} />
    : <PinPad key="b" title="Type it again" note="To be sure." onDone={(p) => { if (p === first) onSet(p); else { setFirst(null); setErr("They didn’t match. Start again."); } }} />;
}

/** What opens Calm-e when the journal is locked. */
export function LockScreen() {
  const { state, question } = useLock();
  const [mode, setMode] = useState<"pin" | "answer" | "lost">("pin");
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState("");
  const [wait, setWait] = useState(waitLeft());
  const [erase, setErase] = useState(false);
  useEffect(() => {
    if (wait <= 0) return;
    const t = window.setInterval(() => setWait(waitLeft()), 500);
    return () => window.clearInterval(t);
  }, [wait > 0]);
  const waiting = wait > 0 ? `Too many tries. Try again in ${wait > 60000 ? `${Math.ceil(wait / 60000)} min` : `${Math.ceil(wait / 1000)} s`}.` : undefined;

  if (state === "newPin") {
    return (
      <main className="lock" aria-label="Set a new passcode">
        <NewPin title="Set a new passcode" onSet={async (p) => { setBusy(true); await setNewPin(p); }} />
      </main>
    );
  }

  const tryPin = async (pin: string) => {
    if (waitLeft() > 0) { setWait(waitLeft()); return; }
    setBusy(true);
    const ok = await unlockPin(pin);
    setBusy(false);
    if (!ok) { setErr("Wrong passcode."); setWait(waitLeft()); }
  };
  const tryAnswer = async () => {
    if (!answer.trim() || waitLeft() > 0) { setWait(waitLeft()); return; }
    setBusy(true);
    const ok = await unlockAnswer(answer);
    setBusy(false);
    if (!ok) { setErr("That answer doesn’t match."); setWait(waitLeft()); setMode("lost"); }
  };

  return (
    <main className="lock" aria-label="Calm-e is locked">
      <svg className="lock-icon" aria-hidden="true" width="56" height="56" viewBox="0 0 56 56"><circle cx="28" cy="28" r="27" fill="var(--accent)" /><rect x="18" y="25" width="20" height="15" rx="3.5" fill="var(--accent-ink)" /><path d="M22 25v-4a6 6 0 0 1 12 0v4" fill="none" stroke="var(--accent-ink)" strokeWidth="3" /></svg>
      {mode === "pin" && (
        <>
          <PinPad title="Enter passcode" note="Your journal is locked." error={waiting ?? err} busy={busy || !!waiting} onDone={tryPin} />
          <button type="button" className="text-btn press lock-link" onClick={() => { setErr(undefined); setMode("answer"); }}>Forgot passcode?</button>
        </>
      )}
      {mode !== "pin" && (
        <div className="lock-answer">
          <h1 className="pin-title">Answer your question</h1>
          <p className="pin-note">{question}</p>
          <input className="field" aria-label="Your answer" value={answer} autoFocus autoComplete="off" autoCapitalize="none" onChange={(e) => setAnswer(e.target.value)} onKeyDown={(e) => e.key === "Enter" && tryAnswer()} placeholder="Your answer" />
          <p className="pin-error" aria-live="assertive">{busy ? "Checking…" : waiting ?? err ?? ""}</p>
          <button type="button" className="big-btn press" onClick={tryAnswer} disabled={busy || !!waiting}>Open my journal</button>
          <button type="button" className="text-btn press lock-link" onClick={() => { setErr(undefined); setMode("pin"); }}>Use passcode</button>
          {mode === "lost" && (
            <div className="lock-lost">
              <p>Without the passcode or this answer, no one can open this journal, not even Calm-e. Keep trying, or erase it and start over on this device.</p>
              {!erase ? (
                <button type="button" className="text-btn press" style={{ color: "#c2372d" }} onClick={() => setErase(true)}>Erase and start over…</button>
              ) : (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
                  <button type="button" className="pill press" style={{ background: "#c2372d", color: "#fff" }} onClick={eraseAll}>Erase everything on this device</button>
                  <button type="button" className="pill soft press" onClick={() => setErase(false)}>Keep trying</button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </main>
  );
}

/** Turn the passcode on: four digits twice, then a question and its answer. */
export function LockSetup({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const [pin, setPin] = useState<string | null>(null);
  const [q, setQ] = useState(QUESTIONS[0]);
  const [own, setOwn] = useState(false);
  const [ownQ, setOwnQ] = useState("");
  const [answer, setAnswer] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (pin == null) return <div className="lock-setup"><NewPin title="Choose a passcode" onSet={setPin} />{onCancel && <button type="button" className="text-btn press lock-link" onClick={onCancel}>Not now</button>}</div>;
  const question = own ? ownQ.trim() : q;
  const save = async () => {
    if (!question) { setErr("Write your question."); return; }
    if (answer.trim().length < 2) { setErr("Write an answer you’ll remember."); return; }
    setBusy(true);
    await enableLock(pin, question, answer);
    setBusy(false);
    onDone();
  };
  return (
    <div className="lock-setup" style={{ padding: "4px 16px 0" }}>
      <h2 className="pin-title" style={{ textAlign: "left" }}>If you forget it</h2>
      <p className="muted" style={{ margin: "4px 0 12px", fontSize: 15 }}>Pick a question only you can answer. Its answer opens your journal if you forget the passcode.</p>
      <div className="card" role="radiogroup" aria-label="Recovery question" style={{ margin: 0 }}>
        {QUESTIONS.map((x) => (
          <button key={x} type="button" role="radio" aria-checked={!own && q === x} className="row press" onClick={() => { setOwn(false); setQ(x); }} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
            <span style={{ flex: 1 }}>{x}</span><span aria-hidden="true" className="radio-dot" data-on={!own && q === x} />
          </button>
        ))}
        <button type="button" role="radio" aria-checked={own} className="row press" onClick={() => setOwn(true)} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
          <span style={{ flex: 1 }}>Write my own question</span><span aria-hidden="true" className="radio-dot" data-on={own} />
        </button>
        {own && <div className="row"><input className="field" autoFocus aria-label="Your question" value={ownQ} maxLength={120} onChange={(e) => setOwnQ(e.target.value)} placeholder="A question only you can answer" /></div>}
      </div>
      <label className="small muted" htmlFor="lock-answer" style={{ display: "block", margin: "14px 4px 4px" }}>Answer</label>
      <input id="lock-answer" className="field" value={answer} autoComplete="off" autoCapitalize="none" onChange={(e) => setAnswer(e.target.value)} placeholder="Capitals and spaces don’t matter" />
      <p className="small" aria-live="polite" style={{ color: "#c2372d", minHeight: 18, margin: "6px 4px" }}>{busy ? "" : err}</p>
      <button type="button" className="big-btn press" onClick={save} disabled={busy}>{busy ? "Locking…" : "Turn on passcode"}</button>
      <p className="note" style={{ padding: "10px 4px 0" }}>Your journal is then kept encrypted on this device. Without the passcode or the answer it can’t be opened, not even by Calm-e.</p>
    </div>
  );
}

/** The passcode section of Settings. */
export function PasscodeSettings({ onLocked }: { onLocked: () => void }) {
  const { state, question } = useLock();
  const [mode, setMode] = useState<null | "setup" | "change" | "off">(null);
  const [err, setErr] = useState<string>();
  const [msg, setMsg] = useState("");
  const on = state === "open";
  return (
    <>
      <div className="card">
        <div className="row"><span style={{ flex: 1 }}>Passcode</span><span className="muted" style={{ fontSize: 15 }}>{on ? "On · 4 digits" : "Off"}</span></div>
        {on && <div className="row" style={{ display: "block" }}><span className="small muted">If you forget it</span><span style={{ display: "block", fontSize: 15 }}>{question}</span></div>}
        {!on && mode == null && <button type="button" className="row press" onClick={() => setMode("setup")} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "var(--accent-text)", fontWeight: 600 }}>Turn on passcode</button>}
        {on && mode == null && (
          <>
            <button type="button" className="row press" onClick={async () => { onLocked(); await lockNow(); }} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "var(--accent-text)", fontWeight: 600 }}>Lock now</button>
            <button type="button" className="row press" onClick={() => setMode("change")} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "var(--accent-text)" }}>Change passcode</button>
            <button type="button" className="row press" onClick={() => { setErr(undefined); setMode("off"); }} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "#c2372d" }}>Turn off passcode</button>
          </>
        )}
      </div>
      {mode === "setup" && <div className="card" style={{ marginTop: 8, paddingBottom: 14 }}><LockSetup onDone={() => { setMode(null); setMsg("Passcode on. Your journal is now encrypted on this device."); }} onCancel={() => setMode(null)} /></div>}
      {mode === "change" && <div className="card" style={{ marginTop: 8, padding: "14px 0" }}><NewPin title="New passcode" onSet={async (p) => { await setNewPin(p); setMode(null); setMsg("Passcode changed."); }} /><button type="button" className="text-btn press lock-link" style={{ display: "block", margin: "8px auto 0" }} onClick={() => setMode(null)}>Cancel</button></div>}
      {mode === "off" && <div className="card" style={{ marginTop: 8, padding: "14px 0" }}><PinPad title="Enter your passcode" note="To turn the lock off." error={err} onDone={async (p) => { if (await disableLock(p)) { setMode(null); setMsg("Passcode off. Your journal is stored without encryption."); } else setErr("Wrong passcode."); }} /><button type="button" className="text-btn press lock-link" style={{ display: "block", margin: "8px auto 0" }} onClick={() => setMode(null)}>Cancel</button></div>}
      <p className="note" aria-live="polite" style={{ marginTop: 6 }}>{msg || (on ? "Calm-e locks when you open it, and after a minute away." : "Keeps your journal private with 4 digits and a question only you can answer.")}</p>
    </>
  );
}
