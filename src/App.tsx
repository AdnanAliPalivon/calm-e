import { useEffect, useState } from "react";
import { useData } from "@/domain/store";
import { Today } from "@/features/Today";
import { Peaks } from "@/features/Peaks";
import { Debrief } from "@/features/Debrief";
import { Onboarding } from "@/features/Onboarding";

type Tab = "today" | "peaks" | "debrief";
const read = (): Tab => (["peaks", "debrief"].includes(location.hash.slice(2)) ? (location.hash.slice(2) as Tab) : "today");

const THEME_COLOUR = { forest: "#f3f0e7", citrine: "#faf3e1", glass: "#0c2622" } as const;

export function App() {
  const d = useData();
  const theme = d.settings.theme;
  const [tab, setTab] = useState<Tab>(read);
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
    <div className="ce" data-theme={theme}>
      <div className="blobs" aria-hidden="true">
        <span style={{ width: 360, height: 360, left: -120, top: -60, background: "#1f8a68" }} />
        <span style={{ width: 280, height: 280, right: -100, top: 260, background: "#c9962a", opacity: 0.55, animationDelay: "-6s" }} />
        <span style={{ width: 340, height: 340, left: -40, bottom: -120, background: "#136a7d", animationDelay: "-12s" }} />
        <span style={{ width: 200, height: 200, right: 30, top: 40, background: "#7fd1a5", animationDelay: "-3s" }} />
      </div>
      {!d.settings.onboarded ? (
        <Onboarding />
      ) : (
        <>
          {tab === "today" && <Today />}
          {tab === "peaks" && <Peaks />}
          {tab === "debrief" && <Debrief />}
          <div className="edge-fade" aria-hidden="true" />
          <nav className="tabs" aria-label="Sections">
            {([["today", "Today", <><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 7v5l3 2" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></>],
              ["peaks", "Peaks", <path d="M2 20L9 8l4 6 3-4 6 10z" fill="currentColor" />],
              ["debrief", "Debrief", <><path d="M6 3h9l4 4v14H6z" fill="currentColor" /><path d="M9 11h7M9 15h7" stroke="var(--page)" strokeWidth="1.8" strokeLinecap="round" /></>]] as const).map(([id, label, icon]) => (
              <a key={id} href={`#/${id}`} aria-current={tab === id ? "page" : undefined} className="press">
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24">{icon}</svg>
                {label}
              </a>
            ))}
          </nav>
        </>
      )}
    </div>
  );
}
