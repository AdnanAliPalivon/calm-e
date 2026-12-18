import { useEffect, useMemo, useRef, useState, type ReactNode, type TouchEvent } from "react";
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
        <button type="button" className="pill primary press" onClick={add} style={{ height: 44 }}>Add</button>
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
      <Dial theme={s.theme} sky={sky} now={now} sleepStart={s.sleepStart} sleepEnd={s.sleepEnd} breaks={s.breaks} sleepColour={actColour(s.theme, SLEEP_K)}
        work={{ from: s.workStart, to: s.playStart, colour: PART[s.theme].work, band: !s.workBeads }} glow={false} moon={null} sunAlt={null}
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
  const [page, setPage] = useState<Page | null>(null);
  useEffect(() => { const on = () => setPage(null); window.addEventListener("calme:settings", on); return () => window.removeEventListener("calme:settings", on); }, []);
  const back = () => setPage(null);
  const opened = useRef<Page | null>(null);
  useEffect(() => {
    const body = document.querySelector(".sheet.open .body");
    body?.scrollTo({ top: 0 });
    // focus follows: into the page's back button, or back to the row it came from
    const el = page ? body?.querySelector<HTMLElement>(".set-back") : opened.current ? body?.querySelector<HTMLElement>(`[data-page=${opened.current}]`) : null;
    el?.focus({ preventScroll: true });
    if (page) opened.current = page;
  }, [page]);
  // Swipe right from the left edge to go back, as in the iPhone's own Settings.
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const edge = {
    onTouchStart: (e: TouchEvent) => { const t = e.touches[0], r = e.currentTarget.getBoundingClientRect(); swipe.current = t.clientX - r.left < 32 ? { x: t.clientX, y: t.clientY } : null; },
    onTouchEnd: (e: TouchEvent) => { const t = e.changedTouches[0], s0 = swipe.current; swipe.current = null; if (s0 && t.clientX - s0.x > 70 && Math.abs(t.clientY - s0.y) < 50) back(); },
  };
  const rows: [Page, string, string, string][] = [
    ["you", "You and your greeting", s.name || "Your name", "#e3a514"],
    ["privacy", "Privacy", lockQuestion() ? "Passcode on" : "Passcode off", "#4f7cac"],
    ["day", "Your day", `${s.location?.name.split(",")[0] ?? "No location"} · ${d.acts.length} activities`, "#2f8f6b"],
    ["look", "Look", THEMES.find((x) => x.id === s.theme)?.name ?? "", "#b0569a"],
    ["language", "Language", LANGS.find((l) => l.id === s.lang)?.native ?? "", "#c2632d"],
    ["data", "Your data", last ? `Last backup ${last === dayKey() ? "today" : last}` : "Not backed up yet", "#6b6f7a"],
  ];
  if (page == null) {
    return (
      <div className="set-home">
        <div className="card" role="list" aria-label="Settings sections" style={{ marginTop: 14 }}>
          {rows.map(([id, label, note, c]) => (
            <button key={id} type="button" role="listitem" data-page={id} className="row press set-row" onClick={() => setPage(id)} aria-label={`${label}: ${note}`}>
              <span className="set-ico" aria-hidden="true" style={{ background: c }}>{ICONS[id]}</span>
              <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block" }}>{label}</span><span className="small muted set-note">{note}</span></span>
              <span aria-hidden="true" style={{ color: "var(--label3)", fontSize: 20 }}>›</span>
            </button>
          ))}
        </div>
        <p className="note">Everything stays on this phone. Nothing is sent to a server.</p>
      </div>
    );
  }
  const title = rows.find((r) => r[0] === page)![1];
  return (
    <div className="set-page" {...edge}>
      <button type="button" className="text-btn press set-back" onClick={back}>‹ Settings</button>
      <h2 className="set-title">{title}</h2>
      {page === "you" && (
        <>
          <div className="card">
            <label className="row" style={{ gap: 12 }}>
              <span style={{ flex: "none", width: 64 }}>Name</span>
              <input className="field" aria-label="Name" value={s.name} onChange={(e) => set({ name: e.target.value.slice(0, 40) })} placeholder="What should Calm-e call you?" style={{ background: "none", padding: 0, flex: 1, minWidth: 0 }} />
            </label>
          </div>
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

        </>
      )}
      {page === "privacy" && (
        <>
          <PasscodeSettings onLocked={() => window.dispatchEvent(new Event("calme:close-settings"))} />

        </>
      )}
      {page === "day" && (
        <>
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

        </>
      )}
      {page === "look" && (
        <>
          <div style={{ padding: "0 16px" }}>
            <ThemeCards value={s.theme} onPick={(theme) => update((x) => ({ ...x, settings: { ...x.settings, theme } }))} />
          </div>
          <div className="card" style={{ marginTop: 10 }}>
            <Switch label="Glowing sun and moon" note="Sunrise and sunset glow as they near; the sun and moon softly pulse." on={s.glow} onChange={(v) => set({ glow: v })} />
          </div>
          <h3 className="section-label">Draw my peaks as</h3>
          <Choice label="Draw my peaks as" value={s.peakView} options={[["range", "Range", "One landscape, a trail to each summit."], ["map", "Trail map", "Contour lines and trails, like a hiking map."], ["ascent", "Ascent", "One mountain per peak; swipe between them."]] as readonly (readonly [PeakView, string, string])[]} onPick={(peakView) => set({ peakView })} />

        </>
      )}
      {page === "language" && (
        <>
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

        </>
      )}
      {page === "data" && (
        <>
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
      )}
    </div>
  );
}

type Page = "you" | "privacy" | "day" | "look" | "language" | "data";
const ico = (d: string) => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>;
const ICONS: Record<Page, ReactNode> = {
  you: ico("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"),
  privacy: ico("M6 11h12v10H6zM8.5 11V7.5a3.5 3.5 0 0 1 7 0V11"),
  day: ico("M12 3v2M12 19v2M3 12h2M19 12h2M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z"),
  look: ico("M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2s-1-1.5-1-2.5 1-1.5 2-1.5h2a4 4 0 0 0 4-4c0-4.4-4-8-9-8zM7.5 11h.01M10 7.5h.01M15 7.5h.01"),
  language: ico("M4 5h9M8.5 3v2M6 5c0 4 3 7 6 8M11 5c0 4-3 8-7 9M13 21l4-9 4 9M14.5 18h5"),
  data: ico("M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v12c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"),
};
