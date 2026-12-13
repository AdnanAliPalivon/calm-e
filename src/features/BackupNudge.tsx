import { useState } from "react";
import { lastBackup, useData } from "@/domain/store";
import { dayKey, saveBackup } from "@/domain/backup";

const LATER = "calme:backup-later";

/** Once a day, a small card asks to save a backup off the phone. */
export function BackupNudge() {
  const d = useData();
  const today = dayKey();
  const [, redraw] = useState(0);
  const [msg, setMsg] = useState("");
  const something = d.entries.length + d.log.length + d.peaks.length + Object.keys(d.plan).length > 0;
  if (!something || lastBackup() === today || localStorage.getItem(LATER) === today) return msg ? <p className="note" role="status">{msg}</p> : null;
  const go = async () => {
    const how = await saveBackup();
    if (how !== "cancelled") setMsg(how === "shared" ? "Backed up for today." : "Backup saved to your downloads.");
    redraw((x) => x + 1);
  };
  return (
    <section className="backup-card rise" aria-label="Daily backup">
      <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34"><circle cx="17" cy="17" r="16" fill="var(--accent)" opacity=".2" /><path d="M11 21.5a4.5 4.5 0 0 1 .6-9 6 6 0 0 1 11.5 1.6A3.8 3.8 0 0 1 23 21.5z" fill="none" stroke="var(--accent-text)" strokeWidth="1.8" strokeLinejoin="round" /><path d="M17 24v-7M14 19.5l3-3 3 3" fill="none" stroke="var(--accent-text)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
      <p><b>Back up today</b>{lastBackup() ? `Last backup: ${lastBackup()}.` : "Your data lives only on this phone."} Save a copy to Files, iCloud or another phone.</p>
      <div style={{ display: "grid", gap: 4, flex: "none" }}>
        <button type="button" className="pill primary press" onClick={go} style={{ height: 36, padding: "0 14px" }}>Back up</button>
        <button type="button" className="text-btn press" onClick={() => { localStorage.setItem(LATER, today); redraw((x) => x + 1); }} style={{ fontSize: 13, minHeight: 28 }}>Later</button>
      </div>
    </section>
  );
}
