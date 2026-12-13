import { useRef, useState } from "react";
import { replaceAll, update, useData } from "@/domain/store";
import { defaults, hm, sanitize, THEMES, type Settings, type ThemeId } from "@/domain/model";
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

export function SettingsSheet({ onGuide, onEdit }: { onGuide: () => void; onEdit: () => void }) {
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
          <input className="field" value={s.name} onChange={(e) => set({ name: e.target.value.slice(0, 40) })} placeholder="What should Calm-e call you?" style={{ background: "none", textAlign: "right", padding: 0 }} />
        </label>
      </div>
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
        <button type="button" className="row press" onClick={onEdit} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
          <span style={{ flex: 1 }}>Sleep, work and play</span><span className="muted" style={{ fontSize: 15 }}>{hm(s.sleepEnd)} · {hm(s.playStart)} · {hm(s.sleepStart)}</span><span aria-hidden="true" style={{ color: "var(--label3)" }}>›</span>
        </button>
        <Switch label="Beads in work hours" note="Off: beads only in play time." on={s.workBeads} onChange={(v) => set({ workBeads: v })} />
      </div>

      <h3 className="section-label">The dial</h3>
      <div className="card">
        <Switch label="Glowing sun and moon" note="Sunrise and sunset glow as they near; the sun and moon breathe." on={s.glow} onChange={(v) => set({ glow: v })} />
        <Switch label="Moon phase" note="Draw tonight’s real moon at night." on={s.moonPhase} onChange={(v) => set({ moonPhase: v })} />
        <button type="button" className="row press" onClick={onGuide} style={{ width: "100%", border: 0, background: "none", textAlign: "left" }}>
          <span style={{ flex: 1 }}>What the dial shows</span><span aria-hidden="true" style={{ color: "var(--label3)" }}>›</span>
        </button>
      </div>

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
