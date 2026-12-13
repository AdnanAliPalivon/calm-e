import { useDictation } from "./dictation";
import { useT } from "@/domain/store";
import { PageHead } from "@/ui/PageHead";
import { useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { update, useData } from "@/domain/store";
import { useClock } from "@/domain/clock";
import { addDays, dayNumber, MONTHS, niceDate, uid } from "@/domain/model";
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

export function Debrief() {
  const { entries, settings } = useData();
  const { today } = useClock(settings.location?.tz);
  const [moodV, setMoodV] = useState(0);
  const [energyV, setEnergyV] = useState(0);
  const mood = Math.round(moodV), energy = Math.round(energyV);
  const [histView, setHistView] = useState<"blocks" | "dial">("blocks");
  const [openDay, setOpenDay] = useState<DateKey | null>(null);
  const [kind, setKind] = useState("reflection");
  const [body, setBody] = useState("");
  const [title, setTitle] = useState("");
  const dict = useDictation(body, setBody);
  const { listening } = dict;
  const msg = dict.msg, setMsg = dict.setMsg;

  const save = () => {
    const text = body.trim(), head = title.trim().slice(0, 120);
    if (!text && !head && !(mood || energy)) { setMsg("Slide your mood, or write a line, first."); return; }
    dict.stop();
    update((d) => ({ ...d, entries: [...d.entries, { id: uid(), date: today, at: Date.now(), kind: "journal", mood, energy, type: kind, title: head, text }] }));
    setBody(""); setTitle(""); setMoodV(0); setEnergyV(0);
    setMsg("Saved. Well done for showing up for yourself today.");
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
  const recent = [...entries].sort((a, b) => b.at - a.at);
  const [more, setMore] = useState(false);
  const [openPage, setOpenPage] = useState<string | null>(null);
  const page = entries.find((e) => e.id === openPage) ?? null;
  const t = useT();
  const k = KINDS.find((x) => x[0] === kind)!;

  return (
    <main className="screen" aria-labelledby="debrief-title">
      <PageHead id="debrief-title" kicker={`${new Date().getHours() >= 17 ? "This evening" : "Today"} · ${niceDate(today)}`} title={t("debrief")} />

      {(
        <>
          <section className="card rise write-card" aria-label="Write a page">
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
              <p style={{ margin: 0, flex: 1, minWidth: 0, font: "600 20px/1.2 var(--title)" }}>{k[2]}</p>
              <label className="kind-pick press">
                <span aria-hidden="true">{k[1]}</span>
                <svg aria-hidden="true" width="10" height="10" viewBox="0 0 10 10"><path d="M2 3.5l3 3 3-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
                <select aria-label="Page type" value={kind} onChange={(e) => setKind(e.target.value)}>
                  {KINDS.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
            </div>
            <input className="field page-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Heading" aria-label="Heading" maxLength={120} />
            <textarea id="page" className={listening ? "field live" : "field"} value={body} onChange={(e) => setBody(e.target.value)} readOnly={listening} aria-label={k[2]} placeholder="Write, or tap the mic and talk. Your words appear as you speak." rows={6} style={{ marginTop: 8 }} />
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
              <button type="button" className="icon-btn mic press" aria-pressed={listening} aria-label={listening ? "Pause dictation" : "Dictate"} onClick={dict.toggle} style={{ width: 44, height: 44, borderRadius: 22 }}>
                <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
              </button>
              <span style={{ flex: 1 }} />
              <button type="button" className="pill primary press" onClick={save}>Save</button>
            </div>
            <p className="small muted" aria-live="polite" style={{ margin: "8px 0 0", minHeight: 18 }}>{msg}</p>
          </section>
          {(
            <section className="card rise" style={{ marginTop: 12, padding: 16 }} aria-label="How are you">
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
          <h2 className="section-label">{t("pages")} · {recent.length}</h2>
          <div className="jlist" role="list" aria-label="Recent pages">
            {recent.slice(0, 3).map((e, i) => <JCard key={e.id} e={e} today={today} i={i} onOpen={() => setOpenPage(e.id)} />)}
            {recent.length > 3 && (
              <>
                {more && recent.slice(3).map((e, i) => <JCard key={e.id} e={e} today={today} i={i} onOpen={() => setOpenPage(e.id)} />)}
                <Pull open={more} n={recent.length - 3} onChange={setMore} />
              </>
            )}
          </div>
        </>
      )}
      <Sheet open={page != null} title={page ? (dayNumber(today) - dayNumber(page.date) === 0 ? "Today" : niceDate(page.date)) : "Page"} onClose={() => setOpenPage(null)}>
        {page && <div style={{ padding: "6px 16px 0" }}><Page e={page} full onDelete={() => setOpenPage(null)} /></div>}
      </Sheet>
    </main>
  );
}

/** A journal page as one compact card: date tile, mood band, heading and a line of text. */
function JCard({ e, today, i, onOpen, hidden }: { e: Entry; today: DateKey; i: number; onOpen: () => void; hidden?: boolean }) {
  const [, m, d] = e.date.split("-").map(Number);
  const ago = dayNumber(today) - dayNumber(e.date);
  const c = e.mood ? faceColour(e.mood) : "var(--fill)";
  const head = e.title || (e.text ? e.text.split(/[.!?\n]/)[0] : e.mood ? MOODS[e.mood - 1] : "A page");
  const line = e.title ? e.text : e.text.slice(head.length).replace(/^[.!?\s]+/, "");
  return (
    <button type="button" role="listitem" className="jcard press rise" tabIndex={hidden ? -1 : 0} onClick={onOpen} style={{ animationDelay: `${0.03 * i}s`, ["--mood" as string]: c }}
      aria-label={`${head}. ${ago === 0 ? "Today" : niceDate(e.date)}${e.mood ? `, mood ${MOODS[e.mood - 1].toLowerCase()}` : ""}. Open`}>
      <span className="jdate" aria-hidden="true"><b>{d}</b><span>{MONTHS[m - 1]}</span></span>
      <span className="jbody">
        <span className="jtop"><span className="jkind">{KIND_NAME[e.type] ?? "Journal"}</span>{ago === 0 ? "Today" : ago === 1 ? "Yesterday" : `${ago} days ago`}</span>
        <span className="jhead">{head}</span>
        {line && <span className="jline">{line}</span>}
      </span>
      {(e.mood > 0 || e.energy > 0) && <span aria-hidden="true" className="jface"><Face mood={e.mood} energy={e.energy} size={34} /></span>}
    </button>
  );
}

/** A handle under the first three cards: drag it down, or tap it, to see the rest. */
function Pull({ open, n, onChange }: { open: boolean; n: number; onChange: (v: boolean) => void }) {
  const y0 = useRef<number | null>(null);
  const moved = useRef(false);
  const down = (e: PointerEvent<HTMLButtonElement>) => { y0.current = e.clientY; moved.current = false; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent<HTMLButtonElement>) => {
    if (y0.current == null) return;
    const dy = e.clientY - y0.current;
    if (dy > 24 && !open) { onChange(true); moved.current = true; y0.current = null; }
    if (dy < -24 && open) { onChange(false); moved.current = true; y0.current = null; }
  };
  return (
    <button type="button" className="pull press" aria-expanded={open} onPointerDown={down} onPointerMove={move} onPointerUp={() => (y0.current = null)}
      onClick={() => { if (!moved.current) onChange(!open); moved.current = false; }} style={{ touchAction: "none" }}>
      <span className="grabber" aria-hidden="true" />
      {open ? "Show fewer" : `Pull down for ${n} more`}
    </button>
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
      <div aria-hidden="true" style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--label2)", fontWeight: 600 }}>
        {words.map((w, i) => <span key={w} style={{ color: r === i + 1 ? "var(--label)" : undefined, transition: "color .2s" }}>{w}</span>)}
      </div>
    </div>
  );
}

const KIND_NAME: Record<string, string> = Object.fromEntries(KINDS.map(([id, label]) => [id, label]));

function Page({ e, full, onDelete }: { e: Entry; full?: boolean; onDelete?: () => void }) {
  const t = new Date(e.at);
  const time = `${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}`;
  return (
    <article className="card" style={{ margin: "0 0 12px", padding: full ? 18 : 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        {(e.mood > 0 || e.energy > 0) && <Face mood={e.mood} energy={e.energy} size={full ? 56 : 40} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div className="jkind">{e.kind === "note" ? "Note" : KIND_NAME[e.type] ?? "Journal"} · {time}</div>
          <div className="feel-chips">
            <span style={{ background: e.mood ? faceColour(e.mood) : "var(--fill)" }}>Mood: {e.mood ? MOODS[e.mood - 1] : "not noted"}</span>
            <span>Energy: {e.energy ? ENERGY[e.energy - 1] : "not noted"}</span>
          </div>
        </div>
      </div>
      {e.title && <h3 style={{ margin: "14px 0 0", font: `600 ${full ? 24 : 20}px/1.25 var(--title)` }}>{e.title}</h3>}
      {e.text && <p style={{ whiteSpace: "pre-wrap", margin: "8px 0 0", fontSize: 17, lineHeight: 1.5 }}>{e.text}</p>}
      <button type="button" className="text-btn" style={{ fontSize: 13, color: "var(--label3)", minHeight: 32, marginTop: 8 }} onClick={() => { update((d) => ({ ...d, entries: d.entries.filter((x) => x.id !== e.id) })); onDelete?.(); }}>Delete this page</button>
    </article>
  );
}
