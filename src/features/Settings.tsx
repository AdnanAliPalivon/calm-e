import { useRef, useState } from "react";
import { replaceAll, update, useData } from "@/domain/store";
import { actColour, defaults, greeting, sanitize, THEMES, uid, type PeakView, type Settings, type ThemeId } from "@/domain/model";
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

export function SettingsSheet() {
  const d = useData();
  const s = d.settings;
  const [locOpen, setLocOpen] = useState(false);
  const set = (patch: Partial<Settings>) => update((x) => ({ ...x, settings: { ...x.settings, ...patch } }));
  const [erase, setErase] = useState(false);
  const [msg, setMsg] = useState("");
  const file = useRef<HTMLInputElement>(null);
  const exportData = () => {
    const blob = new Blob([JSON.stringify(d, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `calm-e-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    setMsg("Saved a copy to your downloads.");
  };
  const importData = async (f: File | undefined) => {
    if (!f) return;
    try {
      const next = sanitize(JSON.parse(await f.text()));
      replaceAll({ ...next, settings: { ...next.settings, onboarded: true } });
      setMsg("Restored from your file.");
    } catch {
      setMsg("That file isn’t a Calm-e backup. Nothing was changed.");
    }
  };
  return (
    <>
      <h3 className="section-label" style={{ marginTop: 14 }}>You</h3>
      <div className="card">
        <label className="row" style={{ gap: 12 }}>
          <span style={{ flex: "none" }}>Name</span>
          <input className="field" aria-label="Name" value={s.name} onChange={(e) => set({ name: e.target.value.slice(0, 40) })} placeholder="What should Calm-e call you?" style={{ background: "none", textAlign: "right", padding: 0 }} />
        </label>
      </div>
      <h3 className="section-label">Greeting</h3>
      <Choice label="Greeting" value={s.greet ? "own" : "time"} options={[["time", "By the time of day", "Good morning, good evening…"], ["own", "In my own words"]] as const}
        onPick={(v) => set({ greet: v === "own" ? s.greet || "Welcome back" : "" })} />
      {s.greet !== "" && (
        <div className="card" style={{ marginTop: 8 }}>
          <label className="row" style={{ gap: 12 }}>
            <span style={{ flex: "none" }}>Words</span>
            <input className="field" aria-label="Greeting words" value={s.greet} maxLength={40} onChange={(e) => set({ greet: e.target.value.trimStart() || " " })} onBlur={(e) => set({ greet: e.target.value.trim() || "Welcome back" })} style={{ background: "none", textAlign: "right", padding: 0 }} />
          </label>
        </div>
      )}
      <p className="note" style={{ marginTop: 6 }}>Today will say: <b>{greeting(new Date().getHours(), s.name, s.greet, translate(s.lang, d.words))}</b></p>

      <h3 className="section-label">Language</h3>
      <Choice label="Language" value={s.lang} options={LANGS.map((l) => [l.id, l.native] as const)} onPick={(lang) => set({ lang })} />
      {s.lang === "wbl" && (
        <>
          <p className="note" style={{ marginTop: 6 }}>Type the Wakhi for each word. Any you leave blank show in English. {Object.keys(d.words).length} of {Object.keys(WORDS).length} done.</p>
          <div className="card" role="list" aria-label="Wakhi words">
            {(Object.keys(WORDS) as WordKey[]).map((k) => (
              <label key={k} role="listitem" className="row" style={{ gap: 10 }}>
                <span className="muted" style={{ flex: "0 0 44%", fontSize: 15 }}>{WORDS[k]}</span>
                <input className="field" lang="wbl" aria-label={`Wakhi for ${WORDS[k]}`} value={d.words[k] ?? ""} maxLength={60} placeholder="—"
                  onChange={(e) => update((x) => { const words = { ...x.words }; if (e.target.value) words[k] = e.target.value; else delete words[k]; return { ...x, words }; })}
                  style={{ background: "none", padding: 0, flex: 1, minWidth: 0 }} />
              </label>
            ))}
          </div>
        </>
      )}

      <h3 className="section-label">Theme</h3>
      <div style={{ padding: "0 16px" }}>
        <ThemeCards value={s.theme} onPick={(theme) => update((x) => ({ ...x, settings: { ...x.settings, theme } }))} />
      </div>

      <h3 className="section-label">Your day</h3>
      <div className="card">
        <button type="button" className="row press" aria-expanded={locOpen} onClick={() => setLocOpen(!locOpen)} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
          <span style={{ flex: 1 }}>Location</span><span className="muted" style={{ maxWidth: "60%", textAlign: "right", fontSize: 15 }}>{s.location?.name ?? "Not set"}</span><span aria-hidden="true" style={{ color: "var(--label3)" }}>›</span>
        </button>
        <div className={locOpen ? "fold open" : "fold"}><div><div style={{ padding: "8px 16px 12px" }}>
          <PlaceSearch value={s.location} onPick={(location) => { update((x) => ({ ...x, settings: { ...x.settings, location } })); setLocOpen(false); }} />
        </div></div></div>
      </div>
      <div className="card" style={{ marginTop: 8 }}>
        <DayBudget s={s} theme={s.theme} onChange={(next) => update((x) => ({ ...x, settings: next }))} />
      </div>

      <h3 className="section-label">What beads can be for</h3>
      <Activities theme={s.theme} />
      <p className="note" style={{ marginTop: 6 }}>Deleting one clears it from today’s plan. Sessions you already did stay in your history.</p>

      <h3 className="section-label">The dial</h3>
      <div className="card">
        <Switch label="Glowing sun and moon" note="Sunrise and sunset glow as they near; the sun and moon softly pulse." on={s.glow} onChange={(v) => set({ glow: v })} />
      </div>
      <p className="note" style={{ marginTop: 6 }}>Tap ? on the dial for what each part means.</p>

      <h3 className="section-label">Draw my peaks as</h3>
      <Choice label="Draw my peaks as" value={s.peakView} options={[["range", "Range", "One landscape, a trail to each summit."], ["map", "Trail map", "Contour lines and trails, like a hiking map."], ["ascent", "Ascent", "One mountain per peak; swipe between them."]] as readonly (readonly [PeakView, string, string])[]} onPick={(peakView) => set({ peakView })} />

      <h3 className="section-label">Your data</h3>
      <div className="card">
        <button type="button" className="row press" onClick={exportData} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "var(--accent-text)" }}>Save a backup file</button>
        <button type="button" className="row press" onClick={() => file.current?.click()} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "var(--accent-text)" }}>Restore from a backup file</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { importData(e.target.files?.[0]); e.target.value = ""; }} />
        {!erase ? (
          <button type="button" className="row press" onClick={() => setErase(true)} style={{ width: "100%", border: 0, background: "none", textAlign: "left", color: "#c2372d" }}>Erase everything…</button>
        ) : (
          <div className="row" style={{ flexWrap: "wrap" }}>
            <span style={{ flex: "1 1 100%", fontSize: 15 }}>Erase all plans, sessions, peaks, journal pages and settings from this device? This can’t be undone.</span>
            <button type="button" className="pill press" onClick={() => { replaceAll(defaults()); localStorage.removeItem("calme:timer"); setErase(false); }} style={{ background: "#c2372d", color: "#fff" }}>Erase everything</button>
            <button type="button" className="pill soft press" onClick={() => setErase(false)}>Keep my data</button>
          </div>
        )}
      </div>
      <p className="note" aria-live="polite">{msg || "Everything stays on this device. Nothing is sent to a server. Animations follow your Reduce Motion setting."}</p>
    </>
  );
}
