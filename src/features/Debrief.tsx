import { useEffect, useRef, useState } from "react";
import { update, useData } from "@/domain/store";
import { useClock } from "@/domain/clock";
import { addDays, dayNumber, niceDate, uid } from "@/domain/model";
import { Todos } from "./Todos";

const MOODS = ["Heavy", "Low", "Even", "Good", "Light"], ENERGY = ["Depleted", "Low", "Steady", "Strong", "Full"];
const KINDS: [string, string, string][] = [
  ["reflection", "Reflection", "What stood out today?"], ["gratitude", "Gratitude", "Today I’m grateful for…"],
  ["lesson", "Lesson", "What I learned, and how I’ll carry it."], ["decision", "Decision", "The decision, the options, and why."],
  ["observation", "Observation", "What did I notice?"], ["question", "Question", "The question I’m living with."],
  ["dream", "Dream", "What did I see?"], ["book", "Book note", "Idea, passage, response."],
];
const MOOD_COL = ["", "#6b7d89", "#9fb0b8", "#c9c2a8", "#d9a943", "#f0d88a"];

/** What the page says back: fixed, written rules on the two answers. No scores, no predictions. */
export function reading(m: number, e: number) {
  if (!m && !e) return "";
  const mm = m || 3, ee = e || 3;
  if (mm <= 2 && ee <= 2) return "Heavy and spent. That’s a lot to carry after a long day. Two lines are enough tonight, then rest. You can come back to it tomorrow.";
  if (mm <= 2) return "Something is weighing on you, even with energy left. Naming it can loosen its grip. Try writing just what happened, without judging it.";
  if (ee <= 2) return "A fair day that wore you out. Note one thing that went well, then let the evening be easy.";
  if (mm >= 4 && ee >= 4) return "A good day, and you feel it. Write down what made it work, so you can find your way back to it.";
  return "Steady. Days like this rarely get remembered. A few lines will keep it.";
}

type SR = { lang: string; continuous: boolean; interimResults: boolean; onresult: (e: any) => void; onerror: (e: any) => void; onend: () => void; start: () => void; stop: () => void };

function MoodSky({ m, e }: { m: number; e: number }) {
  const any = m || e;
  const n = 4 + (e || 3) * 2, len = 3 + (e || 3) * 1.4;
  const cloud = ({ 5: ["translate(70px,52px) scale(1)", 0, "#f4efe3"], 4: ["translate(38px,52px) scale(1)", 1, "#f4efe3"], 3: ["translate(26px,50px) scale(1.35)", 1, "#f4efe3"], 2: ["translate(14px,50px) scale(1.6)", 1, "#9fb0b8"], 1: ["translate(12px,44px) scale(1.7)", 1, "#6b7d89"] } as Record<number, [string, number, string]>)[m || 3];
  return (
    <svg role="img" aria-label={`Mood ${m ? MOODS[m - 1].toLowerCase() : "not noted"}, energy ${e ? ENERGY[e - 1].toLowerCase() : "not noted"}`} width="76" height="64" viewBox="0 0 76 64" style={{ flex: "none" }}>
      <circle cx="34" cy="30" r="14" fill="none" stroke="var(--label3)" strokeWidth="1.6" strokeDasharray="3 4" style={{ opacity: any ? 0 : 1, transition: "opacity .3s" }} />
      <g className="rays" style={{ transform: `scale(${any ? 1 : 0.4})`, opacity: any ? (m && m <= 2 ? 0.55 : 1) : 0 }}>
        {Array.from({ length: n }, (_, i) => {
          const a = (i / n) * Math.PI * 2 - Math.PI / 2;
          return <line key={i} x1={30 + Math.cos(a) * 17} y1={28 + Math.sin(a) * 17} x2={30 + Math.cos(a) * (17 + len)} y2={28 + Math.sin(a) * (17 + len)} stroke="#d9a943" strokeWidth="2" strokeLinecap="round" />;
        })}
        <circle cx="30" cy="28" r="13" fill="#d9a943" />
      </g>
      <path className="cloud" d="M0 0 h30 a9 9 0 0 0 -4 -17 a12 12 0 0 0 -23 3 a7 7 0 0 0 -3 14z" fill={cloud[2]} stroke="#a9b7a6" style={{ transform: cloud[0], opacity: any ? cloud[1] : 0 }} />
      {m === 1 && [20, 30, 40, 50].map((x) => <line key={x} className="rise" x1={x} y1="50" x2={x - 3} y2="58" stroke="#6b7d89" strokeWidth="1.6" strokeLinecap="round" />)}
    </svg>
  );
}

export function Debrief() {
  const { entries, settings } = useData();
  const { today } = useClock(settings.location?.tz);
  const [mode, setMode] = useState<"journal" | "note" | "todo">("journal");
  const [mood, setMood] = useState(0);
  const [energy, setEnergy] = useState(0);
  const [kind, setKind] = useState("reflection");
  const [body, setBody] = useState("");
  const [listening, setListening] = useState(false);
  const [msg, setMsg] = useState("");
  const rec = useRef<SR | null>(null);
  useEffect(() => () => { try { rec.current?.stop(); } catch { /* already stopped */ } }, []);

  const mic = () => {
    if (listening) { try { rec.current?.stop(); } catch { /* */ } setListening(false); setMsg(""); return; }
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) { setMsg("Dictation isn’t available in this browser. Use the mic on your iPhone keyboard instead."); return; }
    try {
      const r = new Ctor();
      r.lang = navigator.language || "en-US"; r.continuous = true; r.interimResults = false;
      r.onresult = (ev) => {
        let t = "";
        for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) t += ev.results[i][0].transcript;
        if (t) setBody((b) => (b ? `${b.trim()} ` : "") + t.trim());
      };
      r.onerror = (ev) => { setListening(false); setMsg(ev?.error === "not-allowed" ? "Couldn’t hear you: the microphone is blocked. Allow it in Settings, or type instead." : "Dictation stopped. Tap the mic to try again, or type instead."); };
      r.onend = () => setListening(false);
      r.start(); rec.current = r; setListening(true); setMsg("Listening… speak naturally.");
    } catch {
      setMsg("The microphone isn’t available here. Type instead.");
    }
  };

  const save = () => {
    const text = body.trim();
    if (!text && !(mode === "journal" && (mood || energy))) { setMsg(mode === "note" ? "Write something first." : "Note your mood, or write a line, first."); return; }
    try { rec.current?.stop(); } catch { /* */ }
    update((d) => ({ ...d, entries: [...d.entries, { id: uid(), date: today, at: Date.now(), kind: mode === "note" ? "note" : "journal", mood: mode === "journal" ? mood : 0, energy: mode === "journal" ? energy : 0, type: mode === "journal" ? kind : "note", text }] }));
    setBody(""); setMood(0); setEnergy(0);
    setMsg(mode === "note" ? "Note saved." : "Saved. Well done for showing up for yourself today.");
  };

  // nine weeks of moods, newest last
  const start = addDays(today, -62);
  const byDay = new Map<string, number>();
  for (const e of entries) if (e.kind === "journal" && e.mood && e.date >= start) byDay.set(e.date, e.mood);
  const band = Array.from({ length: 63 }, (_, i) => byDay.get(addDays(start, i)) ?? 0);
  const recent = [...entries].sort((a, b) => b.at - a.at).slice(0, 6);
  const k = KINDS.find((x) => x[0] === kind)!;

  return (
    <main className="screen" aria-labelledby="debrief-title">
      <header className="head rise">
        <div className="grow">
          <p className="kicker">{new Date().getHours() >= 17 ? "This evening" : "Today"} · {niceDate(today)}</p>
          <h1 id="debrief-title" className="title">Debrief</h1>
        </div>
      </header>
      <div style={{ padding: "8px 16px 0" }}>
        <div className="seg" role="group" aria-label="Write">
          {(["journal", "note", "todo"] as const).map((x) => <button key={x} type="button" aria-pressed={mode === x} onClick={() => { setMode(x); setMsg(""); }} style={{ minHeight: 36, fontSize: 15 }}>{x === "todo" ? "To-do" : x[0].toUpperCase() + x.slice(1)}</button>)}
        </div>
      </div>

      {mode === "todo" ? (
        <><h2 className="section-label">To-do</h2><Todos /></>
      ) : (
        <>
          {mode === "journal" && (
            <section className="card rise" style={{ marginTop: 14, padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <MoodSky m={mood} e={energy} />
                <div>
                  <h2 style={{ margin: 0, font: "600 20px/1.2 var(--title)" }}>How are you, really?</h2>
                  <p className="muted" style={{ margin: "2px 0 0", fontSize: 15 }}>{mood || energy ? `${mood ? MOODS[mood - 1] : "Mood not noted"} · ${energy ? `${ENERGY[energy - 1].toLowerCase()} energy` : "energy not noted"}` : "Two taps. No wrong answers."}</p>
                </div>
              </div>
              <p className="small muted" style={{ margin: "14px 0 6px", fontWeight: 600 }}>Mood</p>
              <div className="chips" role="group" aria-label="Mood">{MOODS.map((x, i) => <button key={x} type="button" className="chip press" aria-pressed={mood === i + 1} onClick={() => setMood(mood === i + 1 ? 0 : i + 1)}>{x}</button>)}</div>
              <p className="small muted" style={{ margin: "12px 0 6px", fontWeight: 600 }}>Energy</p>
              <div className="chips" role="group" aria-label="Energy">{ENERGY.map((x, i) => <button key={x} type="button" className="chip press" aria-pressed={energy === i + 1} onClick={() => setEnergy(energy === i + 1 ? 0 : i + 1)}>{x}</button>)}</div>
              <div className={reading(mood, energy) ? "fold open" : "fold"}><div>
                <p style={{ margin: "14px 0 0", padding: "12px 14px", borderRadius: 14, background: "var(--fill)", font: "italic 400 17px/1.4 var(--title)" }}>{reading(mood, energy)}</p>
              </div></div>
            </section>
          )}
          {mode === "journal" && (
            <>
              <h2 className="section-label">Write a page</h2>
              <div className="chips" role="group" aria-label="Page type" style={{ padding: "0 16px", flexWrap: "nowrap", overflowX: "auto", scrollbarWidth: "none" }}>
                {KINDS.map(([id, label]) => <button key={id} type="button" className="chip press" aria-pressed={kind === id} onClick={() => setKind(id)} style={{ flex: "none" }}>{label}</button>)}
              </div>
            </>
          )}
          <section className="card rise" style={{ marginTop: 12, padding: 14 }}>
            <label htmlFor="page" style={{ display: "block", font: "600 20px var(--title)", marginBottom: 8 }}>{mode === "note" ? "A quick note" : k[2]}</label>
            <textarea id="page" className="field" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write, or tap the mic and talk." rows={6} />
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
              <button type="button" className="icon-btn mic press" aria-pressed={listening} aria-label={listening ? "Stop dictation" : "Dictate"} onClick={mic} style={{ width: 44, height: 44, borderRadius: 22 }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
              <span style={{ flex: 1 }} />
              <button type="button" className="pill primary press" onClick={save}>Save</button>
            </div>
            <p className="small muted" aria-live="polite" style={{ margin: "8px 0 0", minHeight: 18 }}>{msg}</p>
          </section>
          <p className="note">Kept on this device, for you only. No patient names or details.</p>
        </>
      )}

      <h2 className="section-label">Nine weeks of moods</h2>
      <div className="card">
        <div className="band" role="img" aria-label={`${band.filter(Boolean).length} days with a mood noted in the last nine weeks`}>
          {band.map((v, i) => <span key={i} className="pop" style={{ width: v ? 14 : 8, height: v ? 14 : 8, background: v ? MOOD_COL[v] : "var(--fill)", animationDelay: `${0.1 + i * 0.006}s` }} />)}
        </div>
        <div style={{ display: "flex", gap: 12, padding: "0 14px 12px", flexWrap: "wrap" }} className="small muted">
          {MOODS.map((x, i) => <span key={x} style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: MOOD_COL[i + 1] }} />{x}</span>)}
        </div>
      </div>

      {recent.length > 0 && (
        <>
          <h2 className="section-label">Recent pages</h2>
          <div className="card">
            {recent.map((e) => (
              <details key={e.id} className="row" style={{ display: "block" }}>
                <summary style={{ cursor: "pointer", listStyle: "none", display: "flex", gap: 10, alignItems: "baseline" }}>
                  {e.mood > 0 && <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: MOOD_COL[e.mood], flex: "none" }} />}
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{e.text || (e.mood ? `Mood: ${MOODS[e.mood - 1]}` : "")}</span>
                  <span className="small muted">{dayNumber(today) - dayNumber(e.date) === 0 ? "Today" : niceDate(e.date)}</span>
                </summary>
                <p style={{ whiteSpace: "pre-wrap", margin: "8px 0 4px", fontSize: 15 }}>{e.text}</p>
                <button type="button" className="text-btn" style={{ fontSize: 13, color: "var(--label3)", minHeight: 32 }} onClick={() => update((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== e.id) }))}>Delete this page</button>
              </details>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
