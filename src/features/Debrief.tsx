import { useEffect, useRef, useState, type CSSProperties } from "react";
import { update, useData } from "@/domain/store";
import { useClock } from "@/domain/clock";
import { addDays, dayNumber, niceDate, uid } from "@/domain/model";
import { Todos } from "./Todos";
import { Face, faceColour } from "@/ui/Face";
import { Sheet } from "@/ui/Sheet";
import type { DateKey } from "@/engines/types";
import type { Entry } from "@/domain/model";

const MOODS = ["Heavy", "Low", "Even", "Good", "Light"], ENERGY = ["Depleted", "Low", "Steady", "Strong", "Full"];
const KINDS: [string, string, string][] = [
  ["reflection", "Reflection", "What stood out today?"], ["gratitude", "Gratitude", "Today I’m grateful for…"],
  ["lesson", "Lesson", "What I learned, and how I’ll carry it."], ["decision", "Decision", "The decision, the options, and why."],
  ["observation", "Observation", "What did I notice?"], ["question", "Question", "The question I’m living with."],
  ["dream", "Dream", "What did I see?"], ["book", "Book note", "Idea, passage, response."],
];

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

export function Debrief() {
  const { entries, settings } = useData();
  const { today } = useClock(settings.location?.tz);
  const [mode, setMode] = useState<"journal" | "note" | "todo">("journal");
  const [moodV, setMoodV] = useState(0);
  const [energyV, setEnergyV] = useState(0);
  const mood = Math.round(moodV), energy = Math.round(energyV);
  const [histView, setHistView] = useState<"blocks" | "dial">("blocks");
  const [openDay, setOpenDay] = useState<DateKey | null>(null);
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
    setBody(""); setMoodV(0); setEnergyV(0);
    setMsg(mode === "note" ? "Note saved." : "Saved. Well done for showing up for yourself today.");
  };

  // nine weeks of moods, newest last
  const start = addDays(today, -62);
  const days = Array.from({ length: 63 }, (_, i) => {
    const k = addDays(start, i), list = entries.filter((e) => e.date === k), moods = list.filter((e) => e.mood).map((e) => e.mood);
    return { k, n: list.length, mood: moods.length ? moods.reduce((a, b) => a + b, 0) / moods.length : 0 };
  });
  const daysWritten = days.filter((x) => x.n).length, pagesCount = days.reduce((a, x) => a + x.n, 0);
  const dayLabel = (x: { k: DateKey; n: number; mood: number }) => `${niceDate(x.k)}: ${x.n ? `${x.n} ${x.n === 1 ? "page" : "pages"}${x.mood ? `, mood ${MOODS[Math.round(x.mood) - 1].toLowerCase()}` : ""}` : "nothing written"}`;
  const dotStyle = (x: { n: number; mood: number; k: DateKey }): CSSProperties => ({
    width: x.n ? 26 : 10, height: x.n ? 26 : 10, background: x.mood ? faceColour(x.mood) : x.n ? "var(--card)" : "var(--fill)",
    border: x.n && !x.mood ? "2px solid var(--label3)" : x.k === today ? "2px solid var(--label2)" : 0,
  });
  const openPages = openDay ? entries.filter((e) => e.date === openDay).sort((a, b) => a.at - b.at) : [];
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
              <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                <Face mood={moodV} energy={energyV} label={mood || energy ? `A face that looks ${mood ? MOODS[mood - 1].toLowerCase() : "unsure"}, with ${energy ? ENERGY[energy - 1].toLowerCase() : "unnoted"} energy` : "A face waiting for your answer"} />
                <div>
                  <h2 style={{ margin: 0, font: "600 20px/1.2 var(--title)" }}>How are you, really?</h2>
                  <p className="muted" style={{ margin: "2px 0 0", fontSize: 15 }}>{mood || energy ? `${mood ? MOODS[mood - 1] : "Mood not noted"} · ${energy ? `${ENERGY[energy - 1].toLowerCase()} energy` : "energy not noted"}` : "Slide each one. No wrong answers."}</p>
                </div>
              </div>
              <Feel name="Mood" words={MOODS} value={moodV} onChange={setMoodV} track="linear-gradient(90deg, #8fa3b4, #c9cdc4 30%, #f1dfae 55%, #f6c766 80%, #f7a948)" />
              <Feel name="Energy" words={ENERGY} value={energyV} onChange={setEnergyV} track="linear-gradient(90deg, #b7b0c9, #c9cdc4 35%, #a9d3b8 65%, #4fb38a)" />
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

      <div style={{ display: "flex", alignItems: "flex-end", gap: 10, margin: "22px 16px 6px 20px" }}>
        <h2 className="section-label" style={{ margin: 0, flex: 1 }}>Nine weeks of pages</h2>
        <div className="seg" role="group" aria-label="Journal history view" style={{ width: 150 }}>
          <button type="button" aria-pressed={histView === "blocks"} onClick={() => setHistView("blocks")}>Blocks</button>
          <button type="button" aria-pressed={histView === "dial"} onClick={() => setHistView("dial")}>Dial</button>
        </div>
      </div>
      <div className="card">
        {histView === "blocks" ? (
          <div className="band" role="group" aria-label={`${daysWritten} days with pages in the last nine weeks. Tap a day to read it.`}>
            {days.map((x, i) => (
              <button key={x.k} type="button" className="pop day-dot" aria-label={dayLabel(x)} disabled={!x.n} onClick={() => setOpenDay(x.k)}
                style={{ ...dotStyle(x), animationDelay: `${0.1 + i * 0.006}s` }} />
            ))}
          </div>
        ) : (
          <svg role="group" aria-label={`${daysWritten} days with pages in the last nine weeks. Tap a day to read it.`} viewBox="0 0 300 300" style={{ display: "block", width: "100%", maxWidth: 320, margin: "0 auto", padding: 10 }}>
            <circle cx="150" cy="150" r="136" fill="var(--fill)" />
            {days.map((x, i) => {
              const a1 = (i / 63) * Math.PI * 2, a2 = ((i + 0.86) / 63) * Math.PI * 2, R1 = 70, R2 = x.n ? 132 : 104;
              const pt = (r: number, a: number) => `${(150 + r * Math.sin(a)).toFixed(1)} ${(150 - r * Math.cos(a)).toFixed(1)}`;
              return (
                <path key={x.k} className="fade" role={x.n ? "button" : undefined} aria-label={x.n ? dayLabel(x) : undefined} onClick={() => x.n && setOpenDay(x.k)}
                  d={`M${pt(R1, a1)} L${pt(R2, a1)} A${R2} ${R2} 0 0 1 ${pt(R2, a2)} L${pt(R1, a2)} A${R1} ${R1} 0 0 0 ${pt(R1, a1)}Z`}
                  fill={x.mood ? faceColour(x.mood) : x.n ? "var(--card)" : "var(--sep)"} stroke={x.n && !x.mood ? "var(--label3)" : "none"} strokeWidth="1"
                  style={{ cursor: x.n ? "pointer" : undefined, animationDelay: `${i * 0.008}s`, opacity: x.n ? 1 : 0.5 }} />
              );
            })}
            <circle cx="150" cy="150" r="62" fill="var(--card)" />
            <text x="150" y="146" textAnchor="middle" style={{ font: "700 26px var(--title)" }} fill="var(--label)">{pagesCount}</text>
            <text x="150" y="166" textAnchor="middle" fontSize="12" fill="var(--label2)">{pagesCount === 1 ? "page" : "pages"} · 9 weeks</text>
            <text x="150" y="20" textAnchor="middle" fontSize="10" fill="var(--label2)">today</text>
          </svg>
        )}
        <div style={{ display: "flex", gap: 12, padding: "0 14px 12px", flexWrap: "wrap" }} className="small muted">
          {MOODS.map((x, i) => <span key={x} style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, background: faceColour(i + 1) }} />{x}</span>)}
          <span style={{ display: "flex", alignItems: "center", gap: 5 }}><span style={{ width: 10, height: 10, borderRadius: 5, border: "1.5px solid var(--label3)" }} />Page, no mood</span>
        </div>
      </div>
      <Sheet open={openDay != null} title={openDay ? niceDate(openDay) : ""} onClose={() => setOpenDay(null)}>
        <div style={{ padding: "8px 16px 0" }}>
          {openPages.length === 0 && <p className="muted">Nothing written this day.</p>}
          {openPages.map((e) => <Page key={e.id} e={e} />)}
        </div>
      </Sheet>

      {recent.length > 0 && (
        <>
          <h2 className="section-label">Recent pages</h2>
          <div className="card">
            {recent.map((e) => (
              <details key={e.id} className="row" style={{ display: "block" }}>
                <summary style={{ cursor: "pointer", listStyle: "none", display: "flex", gap: 10, alignItems: "baseline" }}>
                  {e.mood > 0 && <span aria-hidden="true" style={{ width: 10, height: 10, borderRadius: 5, background: faceColour(e.mood), flex: "none" }} />}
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

/** One slider for a feeling, with five words under it; the face above follows it as it moves. */
function Feel({ name, words, value, onChange, track }: { name: string; words: string[]; value: number; onChange: (v: number) => void; track: string }) {
  const r = Math.round(value);
  return (
    <div style={{ marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <span className="small muted" style={{ fontWeight: 600 }}>{name}</span>
        <span style={{ fontWeight: 600, fontSize: 15 }}>{r ? words[r - 1] : "Not noted"}</span>
      </div>
      <input type="range" className={value ? "feel" : "feel unset"} min={1} max={5} step={0.05} value={value || 3} aria-label={name} aria-valuetext={r ? words[r - 1] : "not noted"}
        onChange={(e) => onChange(Number(e.target.value))} onPointerUp={(e) => onChange(Math.round(Number((e.target as HTMLInputElement).value)))} onKeyUp={(e) => onChange(Math.round(Number((e.target as HTMLInputElement).value)))} style={{ background: track }} />
      <div aria-hidden="true" style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--label3)", fontWeight: 600 }}>
        {words.map((w, i) => <span key={w} style={{ color: r === i + 1 ? "var(--label)" : undefined, transition: "color .2s" }}>{w}</span>)}
      </div>
    </div>
  );
}

const KIND_NAME: Record<string, string> = Object.fromEntries(KINDS.map(([id, label]) => [id, label]));

function Page({ e }: { e: Entry }) {
  const t = new Date(e.at);
  return (
    <article className="card" style={{ margin: "0 0 12px", padding: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {(e.mood > 0 || e.energy > 0) && <Face mood={e.mood} energy={e.energy} size={40} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600 }}>{e.kind === "note" ? "Note" : KIND_NAME[e.type] ?? "Journal"}</div>
          <div className="small muted">{`${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`}{e.mood ? ` · ${MOODS[e.mood - 1]}` : ""}{e.energy ? ` · ${ENERGY[e.energy - 1].toLowerCase()} energy` : ""}</div>
        </div>
      </div>
      {e.text && <p style={{ whiteSpace: "pre-wrap", margin: "10px 0 0", fontSize: 16, lineHeight: 1.45 }}>{e.text}</p>}
      <button type="button" className="text-btn" style={{ fontSize: 13, color: "var(--label3)", minHeight: 32, marginTop: 4 }} onClick={() => update((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== e.id) }))}>Delete this page</button>
    </article>
  );
}
