import { useEffect, useRef, useState } from "react";
import { isTabSwipe, swipeAllowed } from "@/ui/swipe";
import { haptic } from "@/ui/haptic";
import { lockNow, useData, useLock, useT } from "@/domain/store";
import { LockScreen } from "@/features/Lock";
import { Sheet } from "@/ui/Sheet";
import { SettingsSheet } from "@/features/Settings";
import { Today } from "@/features/Today";
import { Peaks } from "@/features/Peaks";
import { Debrief } from "@/features/Debrief";
import { Onboarding } from "@/features/Onboarding";
import { TimerContext, useTimerEngine } from "@/domain/timer";
import { actColour, FOCUS } from "@/domain/model";

type Tab = "today" | "peaks" | "debrief";
const TABS: Tab[] = ["today", "peaks", "debrief"];
const read = (): Tab => (["peaks", "debrief"].includes(location.hash.slice(2)) ? (location.hash.slice(2) as Tab) : "today");

const THEME_COLOUR = { forest: "#f3f0e7", citrine: "#faf3e1", glass: "#0c2622" } as const;

export function App() {
  const d = useData();
  const theme = d.settings.theme;
  const [tab, setTab] = useState<Tab>(read);
  const timer = useTimerEngine();
  const t = useT();
  const [settings, setSettings] = useState(false);
  const swipe = useRef<{ x: number; y: number; at: number } | null>(null);
  const lk = useLock();
  // Lock again after a minute away (another app, or the phone asleep).
  useEffect(() => {
    let hiddenAt = 0;
    const on = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= 60_000) { setSettings(false); void lockNow(); }
    };
    document.addEventListener("visibilitychange", on);
    return () => document.removeEventListener("visibilitychange", on);
  }, []);
  useEffect(() => {
    const on = () => setSettings(true), off = () => setSettings(false);
    window.addEventListener("calme:settings", on);
    window.addEventListener("calme:close-settings", off);
    return () => { window.removeEventListener("calme:settings", on); window.removeEventListener("calme:close-settings", off); };
  }, []);
  const ended = timer.ended;
  const endedAct = ended ? d.acts.find((a) => a.id === ended.act) ?? FOCUS : null;
  const glowColour = endedAct ? (endedAct.k < 0 ? "#e3a514" : actColour(theme, endedAct.k)) : "transparent";
  useEffect(() => {
    if (!ended) return;
    const t = window.setTimeout(timer.dismiss, 20000);
    return () => window.clearTimeout(t);
  }, [ended]);
  useEffect(() => {
    const on = () => { setTab(read()); window.scrollTo({ top: 0 }); };
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_COLOUR[theme]);
    document.documentElement.style.background = THEME_COLOUR[theme];
  }, [theme]);
  useEffect(() => {
    document.title = d.settings.onboarded ? `Calm-e · ${tab[0].toUpperCase()}${tab.slice(1)}` : "Calm-e";
  }, [tab, d.settings.onboarded]);

  return (
    <TimerContext.Provider value={timer}>
    <div className="ce" data-theme={theme}>
      <div className="blobs" aria-hidden="true">
        <span style={{ width: 360, height: 360, left: -120, top: -60, background: "#1f8a68" }} />
        <span style={{ width: 280, height: 280, right: -100, top: 260, background: "#c9962a", opacity: 0.55, animationDelay: "-6s" }} />
        <span style={{ width: 340, height: 340, left: -40, bottom: -120, background: "#136a7d", animationDelay: "-12s" }} />
        <span style={{ width: 200, height: 200, right: 30, top: 40, background: "#7fd1a5", animationDelay: "-3s" }} />
      </div>
      {lk.state === "locked" || lk.state === "newPin" ? (
        <LockScreen />
      ) : !d.settings.onboarded ? (
        <Onboarding />
      ) : (
        <>
          <div onTouchStart={(e) => { const t = e.touches[0]; swipe.current = e.touches.length === 1 && swipeAllowed(e.target) ? { x: t.clientX, y: t.clientY, at: Date.now() } : null; }}
            onTouchEnd={(e) => {
              const s0 = swipe.current, t = e.changedTouches[0]; swipe.current = null;
              if (!s0 || settings) return;
              const dx = t.clientX - s0.x;
              if (!isTabSwipe(dx, t.clientY - s0.y, Date.now() - s0.at)) return;
              const next = TABS[TABS.indexOf(tab) + (dx < 0 ? 1 : -1)];
              if (next) { haptic(6); location.hash = `#/${next}`; }
            }}>
            {tab === "today" && <Today />}
            {tab === "peaks" && <Peaks />}
            {tab === "debrief" && <Debrief />}
          </div>
          <Sheet open={settings} title={t("settings")} onClose={() => setSettings(false)}>
            <SettingsSheet />
          </Sheet>
          <div className="edge-fade" aria-hidden="true" />
          <nav className="tabs" aria-label="Sections">
            {([["today", t("today"), <><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>],
              ["peaks", t("peaks"), <path d="M2 20L9 8l4 6 3-4 6 10z" fill="currentColor" />],
              ["debrief", t("debrief"), <><path d="M6 3h9l4 4v14H6z" fill="currentColor" /><path d="M9 11h7M9 15h7" stroke="var(--page)" strokeWidth="1.8" strokeLinecap="round" /></>]] as const).map(([id, label, icon]) => (
              <a key={id} href={`#/${id}`} aria-current={tab === id ? "page" : undefined} className="press">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">{icon}</svg>
                {label}
              </a>
            ))}
          </nav>
        </>
      )}
      {ended && endedAct && (
        <>
          <div className="finish-glow" aria-hidden="true" style={{ ["--glow" as string]: glowColour }} />
          <div className="finish-card pop" role="alertdialog" aria-labelledby="fin-t" aria-describedby="fin-d">
            <span className="finish-ring" style={{ background: glowColour }} aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 16 16" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5l3.2 3L13 4.5" /></svg>
            </span>
            <h2 id="fin-t">{endedAct.name} · 25 minutes done</h2>
            <p id="fin-d">Well done. Stand up, look far away, and take five.</p>
            <button type="button" className="pill primary press" autoFocus onClick={timer.dismiss}>{t("takeBreak")}</button>
          </div>
        </>
      )}
    </div>
    </TimerContext.Provider>
  );
}
