import { useMemo, useRef, useState } from "react";
import { eraseAll, lastBackup, lockQuestion, update, useData } from "@/domain/store";
import { dayKey, restoreFile, saveBackup } from "@/domain/backup";
import { PasscodeSettings } from "./Lock";
import { actColour, greeting, PART, slotStarts, SLEEP_K, THEMES, uid, type PeakView, type Settings, type ThemeId } from "@/domain/model";
import { Dial } from "@/ui/Dial";
import { useClock } from "@/domain/clock";
import { daySky } from "@/engines/sky";
import { TOTAL } from "@/domain/timer";
import { DayBudget } from "@/ui/DayBudget";
import { LANGS, translate, WORDS, type WordKey } from "@/domain/words";
import { PlaceSearch } from "@/ui/PlaceSearch";

export function ThemeCards({ value, onPick, wide }: { value: ThemeId; onPick: (t: ThemeId) => void; wide?: boolean }) {
  return (
    <div role="radiogroup" aria-label="Theme" style={{ display: "grid", gridTemplateColumns: wide ? "1fr" : "repeat(3, minmax(0, 1fr))", gap: 10 }}>
      {THEMES.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={value === t.id} className="press" onClick={() => onPick(t.id)}
          style={{ display: "flex", flexDirection: wide ? "row" : "column", alignItems: "center", gap: wide ? 14 : 8, padding: wide ? 10 : "8px 8px 10px", borderRadius: 20, border: `2px solid ${value === t.id ? "var(--accent)" : "var(--sep)"}`, background: "var(--card)", boxShadow: "var(--shadow)", textAlign: "left", transition: "border-color .3s" }}>
          <svg aria-hidden="true" width={wide ? 84 : 76} height={wide ? 84 : 76} viewBox="0 0 84 84" style={{ flex: "none" }}>
            <rect width="84" height="84" rx="16" fill={t.bg} />
            <rect x="12" y="10" width="60" height="54" rx="14" fill={t.plate} />
            <circle cx="42" cy="37" r="20" fill="#0b1e1b" />
            <path d="M42 37 L42 17 A20 20 0 0 1 61 43 Z" fill="#f3e6c4" />
            <circle cx="42" cy="37" r="8" fill="#f2f7f3" stroke="#1f4a3e" strokeWidth="2" />
            <rect x="18" y="70" width="48" height="7" rx="3.5" fill={t.accent} />
          </svg>
          <span style={{ flex: wide ? 1 : undefined }}>
            <span style={{ display: "block", font: wide ? "600 20px var(--title)" : "600 15px var(--body)" }}>{t.name}</span>
            {wide && <span className="muted" style={{ display: "block", fontSize: 15 }}>{t.text}</span>}
          </span>
        </button>
      ))}
    </div>
  );
}

/** An on/off switch row. */
export function Switch({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="row press switch-row" onClick={() => onChange(!on)} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
      <span style={{ flex: 1, minWidth: 0 }}>{label}{note && <span className="small muted" style={{ display: "block" }}>{note}</span>}</span>
      <span className="switch" aria-hidden="true"><span /></span>
    </button>
  );
}

/** The activities a bead can be for: rename, remove or add your own. */
function Activities({ theme }: { theme: ThemeId }) {
  const { acts } = useData();
  const [draft, setDraft] = useState("");
  const [gone, setGone] = useState<string | null>(null);
  const rename = (id: string, name: string) => update((d) => ({ ...d, acts: d.acts.map((a) => (a.id === id ? { ...a, name: name.slice(0, 40) } : a)) }));
  const tidy = (id: string, el: HTMLInputElement) => { if (!el.value.trim()) { el.value = acts.find((a) => a.id === id)?.name || "Activity"; rename(id, el.value); } else rename(id, el.value.trim()); };
  const remove = (id: string) => {
    update((d) => {
      const plan = Object.fromEntries(Object.entries(d.plan).filter(([, v]) => v !== id));
      return { ...d, acts: d.acts.filter((a) => a.id !== id), plan, peaks: d.peaks.map((p) => (p.act === id ? { ...p, act: null } : p)) };
    });
    setGone(null);
  };
  const add = () => {
    const name = draft.trim().slice(0, 40);
    if (!name) return;
    update((d) => ({ ...d, acts: [...d.acts, { id: uid(), name, k: d.acts.reduce((m, a) => Math.max(m, a.k), -1) + 1 }] }));
    setDraft("");
  };
  return (
    <div className="card" role="list" aria-label="Bead activities">
      {acts.map((a) => (
        <div key={a.id} role="listitem" className="row" style={{ gap: 10 }}>
          <span aria-hidden="true" style={{ width: 14, height: 14, borderRadius: 7, flex: "none", background: actColour(theme, a.k) }} />
          <input className="field" defaultValue={a.name} aria-label={`Rename ${a.name}`} maxLength={40} onBlur={(e) => tidy(a.id, e.target)} onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} style={{ background: "none", padding: 0, flex: 1, minWidth: 0 }} />
          {gone === a.id ? (
            <>
              <button type="button" className="pill press" onClick={() => remove(a.id)} style={{ height: 34, padding: "0 12px", background: "#d0644f", color: "#fff", fontSize: 14 }}>Delete</button>
              <button type="button" className="text-btn press" onClick={() => setGone(null)} style={{ fontSize: 14 }}>Keep</button>
            </>
          ) : (
            <button type="button" className="mk press" aria-label={`Delete ${a.name}`} onClick={() => setGone(a.id)}>
              <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M3 4.5h10M6.5 4.5V3h3v1.5M4.5 4.5l.6 8.5h5.8l.6-8.5" /></svg>
            </button>
          )}
        </div>
      ))}
      <div className="row" style={{ gap: 8 }}>
        <input className="field" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="New activity, like Spanish" aria-label="New activity name" maxLength={40} style={{ flex: 1 }} />
        <button type="button" className="pill primary press" onClick={add} style={{ height: 40 }}>Add</button>
      </div>
    </div>
  );
}

/** Choose one of a few options, iOS style. */
function Choice<T extends string>({ label, value, options, onPick }: { label: string; value: T; options: readonly (readonly [T, string, string?])[]; onPick: (v: T) => void }) {
  return (
    <div className="card" role="radiogroup" aria-label={label}>
      {options.map(([v, l, note]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} className="row press" onClick={() => onPick(v)} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
          <span style={{ flex: 1 }}>{l}{note && <span className="small muted" style={{ display: "block" }}>{note}</span>}</span>
          <span aria-hidden="true" className="radio-dot" data-on={value === v} />
        </button>
      ))}
    </div>
  );
}

/** A small live dial that stays in view while you set your day. */
function DayPreview() {
  const d = useData();
  const s = d.settings;
  const { now, today } = useClock(s.location?.tz);
  const sky = useMemo(() => (s.location ? daySky(today, s.location) : null), [today, s.location]);
  const acts = new Map(d.acts.map((a) => [a.id, a]));
  const slots = slotStarts(s).map((m) => { const a = acts.get(d.plan[m]); return { m, name: a?.name ?? "Open", colour: a ? actColour(s.theme, a.k) : null, state: null }; });
  return (
    <div className="day-preview" aria-hidden="true">
      <Dial theme={s.theme} sky={sky} now={now} sleepStart={s.sleepStart} sleepEnd={s.sleepEnd} sleepColour={actColour(s.theme, SLEEP_K)}
        work={{ from: s.sleepEnd, to: s.playStart, colour: PART[s.theme].work, band: !s.workBeads }} glow={false} moon={null} sunAlt={null}
        slots={slots} sel={null} focus={[]} timer={{ left: TOTAL, total: TOTAL, running: false, name: "", colour: actColour(s.theme, 0) }} onPick={noop} onToggle={noop} />
    </div>
  );
}
const noop = () => {};

export function SettingsSheet() {
  const d = useData();
  const s = d.settings;
  const [locOpen, setLocOpen] = useState(false);
  const [wordsOpen, setWordsOpen] = useState(false);
  const set = (patch: Partial<Settings>) => update((x) => ({ ...x, settings: { ...x.settings, ...patch } }));
  const [erase, setErase] = useState(false);
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const last = lastBackup();
  const backup = async () => {
    const how = await saveBackup();
    setMsg(how === "cancelled" ? "No backup saved." : how === "shared" ? "Backup saved where you chose." : "Backup saved to your downloads.");
  };
  const importData = async (f: File | undefined) => {
    if (!f) return;
    try {
      const kind = await restoreFile(f);
      setMsg(kind === "sealed" ? "Restored. Enter the passcode of that backup to open it." : "Restored from your file.");
    } catch {
      setMsg("That file isn’t a Calm-e backup. Nothing was changed.");
    }
  };
  return (
    <>
      <h3 className="section-label" style={{ marginTop: 14 }}>You</h3>
      <div className="card">
        <label className="row" style={{ gap: 12 }}>
          <span style={{ flex: "none", width: 64 }}>Name</span>
          <input className="field" aria-label="Name" value={s.name} onChange={(e) => set({ name: e.target.value.slice(0, 40) })} placeholder="What should Calm-e call you?" style={{ background: "none", padding: 0, flex: 1, minWidth: 0 }} />
        </label>
      </div>
      <h3 className="section-label">Privacy</h3>
      <PasscodeSettings onLocked={() => window.dispatchEvent(new Event("calme:close-settings"))} />

      <h3 className="section-label">Greeting</h3>
      <div className="card" role="radiogroup" aria-label="Greeting">
        {([[false, "By the time of day", "Good morning, good evening…"], [true, "In my own words", ""]] as const).map(([own, l, note]) => (
          <button key={l} type="button" role="radio" aria-checked={s.greetOwn === own} className="row press" onClick={() => { set({ greetOwn: own }); if (own) window.setTimeout(() => document.getElementById("greet-words")?.focus(), 80); }} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
            <span style={{ flex: 1 }}>{l}{note && <span className="small muted" style={{ display: "block" }}>{note}</span>}</span>
            <span aria-hidden="true" className="radio-dot" data-on={s.greetOwn === own} />
          </button>
        ))}
        <div className={s.greetOwn ? "fold open" : "fold"}><div>
          <div className="row">
            <input className="field" aria-label="Greeting words" value={s.greet} maxLength={40} tabIndex={s.greetOwn ? 0 : -1}
              id="greet-words"
              onChange={(e) => set({ greet: e.target.value })} onBlur={(e) => set({ greet: e.target.value.trim() })}
              placeholder="Subha khair, Welcome back, Salaam…" style={{ flex: 1 }} />
          </div>
        </div></div>
      </div>
      <p className="note" style={{ marginTop: 6 }}>Today will say: <b>{greeting(new Date().getHours(), s.name, s.greetOwn ? s.greet : "", translate(s.lang, d.words))}</b></p>

      <h3 className="section-label">Your day</h3>
      <div className="card">
        <button type="button" className="row press" aria-expanded={locOpen} onClick={() => setLocOpen(!locOpen)} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
          <span style={{ flex: 1 }}>Location</span><span className="muted" style={{ maxWidth: "60%", textAlign: "right", fontSize: 15 }}>{s.location?.name ?? "Not set"}</span><span aria-hidden="true" style={{ color: "var(--label3)" }}>›</span>
        </button>
        <div className={locOpen ? "fold open" : "fold"}><div><div style={{ padding: "8px 16px 12px" }}>
          <PlaceSearch value={s.location} onPick={(location) => { update((x) => ({ ...x, settings: { ...x.settings, location } })); setLocOpen(false); }} />
        </div></div></div>
      </div>
      <div className="card day-card" style={{ marginTop: 8 }}>
        <DayPreview />
        <DayBudget s={s} theme={s.theme} onChange={(next) => update((x) => ({ ...x, settings: next }))} />
      </div>

      <h3 className="section-label">What beads can be for</h3>
      <Activities theme={s.theme} />
      <p className="note" style={{ marginTop: 6 }}>Deleting one clears it from today’s plan. Sessions you already did stay in your history.</p>

      <h3 className="section-label">Look</h3>
      <div style={{ padding: "0 16px" }}>
        <ThemeCards value={s.theme} onPick={(theme) => update((x) => ({ ...x, settings: { ...x.settings, theme } }))} />
      </div>
      <div className="card" style={{ marginTop: 10 }}>
        <Switch label="Glowing sun and moon" note="Sunrise and sunset glow as they near; the sun and moon softly pulse." on={s.glow} onChange={(v) => set({ glow: v })} />
      </div>
      <h3 className="section-label">Draw my peaks as</h3>
      <Choice label="Draw my peaks as" value={s.peakView} options={[["range", "Range", "One landscape, a trail to each summit."], ["map", "Trail map", "Contour lines and trails, like a hiking map."], ["ascent", "Ascent", "One mountain per peak; swipe between them."]] as readonly (readonly [PeakView, string, string])[]} onPick={(peakView) => set({ peakView })} />

      <h3 className="section-label">Language</h3>
      <Choice label="Language" value={s.lang} options={LANGS.map((l) => [l.id, l.native] as const)} onPick={(lang) => { set({ lang }); setWordsOpen(lang === "wbl" && Object.keys(d.words).length === 0); }} />
      {s.lang === "wbl" && (
        <div className="card" style={{ marginTop: 8 }}>
          <button type="button" className="row press" aria-expanded={wordsOpen} onClick={() => setWordsOpen(!wordsOpen)} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
            <span style={{ flex: 1 }}>Wakhi words<span className="small muted" style={{ display: "block" }}>{Object.keys(d.words).length} of {Object.keys(WORDS).length} typed · blank ones show in English</span></span>
            <span aria-hidden="true" style={{ color: "var(--label3)", transition: "transform .3s", transform: `rotate(${wordsOpen ? 90 : 0}deg)` }}>›</span>
          </button>
          {wordsOpen && (
            <div role="list" aria-label="Wakhi words">
              {(Object.keys(WORDS) as WordKey[]).map((k) => (
                <label key={k} role="listitem" className="row" style={{ gap: 10 }}>
                  <span className="muted" style={{ flex: "0 0 44%", fontSize: 15 }}>{WORDS[k]}</span>
                  <input className="field" lang="wbl" aria-label={`Wakhi for ${WORDS[k]}`} value={d.words[k] ?? ""} maxLength={60} placeholder="—"
                    onChange={(e) => update((x) => { const words = { ...x.words }; if (e.target.value) words[k] = e.target.value; else delete words[k]; return { ...x, words }; })}
                    style={{ background: "none", padding: 0, flex: 1, minWidth: 0 }} />
                </label>
              ))}
            </div>
          )}
        </div>
      )}

      <h3 className="section-label">Your data</h3>
      <div className="card">
        <div className="row" style={{ display: "block" }}>
          <span style={{ display: "block", fontWeight: 600 }}>Where it lives</span>
          <span className="small muted">Only on this phone, inside Calm-e’s own storage in the browser. Every change is saved the moment you make it. Nothing is sent to a server.</span>
        </div>
        <div className="row"><span style={{ flex: 1 }}>Last backup</span><span className="muted" style={{ fontSize: 15 }}>{last ? (last === dayKey() ? "Today" : last) : "Never"}</span></div>
        <button type="button" className="row press" onClick={backup} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "var(--accent-text)", fontWeight: 600 }}>Back up now</button>
        <button type="button" className="row press" onClick={() => file.current?.click()} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "var(--accent-text)" }}>Restore from a backup</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { importData(e.target.files?.[0]); e.target.value = ""; }} />
        {!erase ? (
          <button type="button" className="row press" onClick={() => setErase(true)} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "#c2372d" }}>Erase everything…</button>
        ) : (
          <div className="row" style={{ flexWrap: "wrap" }}>
            <span style={{ flex: "1 1 100%", fontSize: 15 }}>Erase all plans, sessions, peaks, journal pages and settings from this device? This can’t be undone.</span>
            <button type="button" className="pill press" onClick={() => { eraseAll(); setErase(false); }} style={{ background: "#c2372d", color: "#fff" }}>Erase everything</button>
            <button type="button" className="pill soft press" onClick={() => setErase(false)}>Keep my data</button>
          </div>
        )}
      </div>
      <p className="note" aria-live="polite">{msg || (lockQuestion() ? "Backups are encrypted: they open only with your passcode or your answer." : "Turn on the passcode above to encrypt your backups too.")}</p>
      <h3 className="section-label">Moving to a new phone</h3>
      <ol className="card steps">
        <li>Here, tap <b>Back up now</b> and choose <b>AirDrop</b> to your new phone, or save it to <b>Files › iCloud Drive</b>.</li>
        <li>On the new phone, open Calm-e and tap <b>Moving from another phone?</b> on the first screen.</li>
        <li>Pick the backup file{lockQuestion() ? ", then enter your passcode" : ""}. Everything is back.</li>
      </ol>
    </>
  );
}
