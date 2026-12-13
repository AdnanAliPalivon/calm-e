import type { ReactNode } from "react";
import { useT } from "@/domain/store";

/** Ask the app to open Settings; every page uses the same button for it. */
export const openSettings = () => window.dispatchEvent(new Event("calme:settings"));

export function SettingsButton() {
  const t = useT();
  return (
    <button type="button" className="icon-btn press" onClick={openSettings} aria-label={t("settings")}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.4" /><circle cx="9" cy="17" r="2.4" />
      </svg>
    </button>
  );
}

/**
 * The top of every page: a small line and the page's buttons on one row at the
 * very top, then the title in full width below.
 */
export function PageHead({ id, kicker, title, actions }: { id: string; kicker: string; title: string; actions?: ReactNode }) {
  return (
    <header className="head rise">
      <div className="head-top">
        <p className="kicker">{kicker}</p>
        <div className="head-btns">{actions}<SettingsButton /></div>
      </div>
      <h1 id={id} className="title">{title}</h1>
    </header>
  );
}
