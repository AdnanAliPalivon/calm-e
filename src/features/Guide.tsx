import type { ReactElement } from "react";
import type { DaySky } from "@/engines/sky";
import type { SkyPart } from "@/ui/Dial";
import { duration, hm, span, type ThemeId } from "@/domain/model";

const T = (a: number | null, b: number | null) => (a != null && b != null ? `${hm(a)}–${hm(b)}` : null);

/** What each part of the dial means, with today's times from the engine. */
export function Guide({ sky, place, focus, sleep, now, actColour }: { sky: DaySky | null; place: string | null; focus: SkyPart | null; theme: ThemeId; sleep: [number, number]; now: number; actColour: string }) {
  const s = sky;
  const rows: { id: SkyPart; icon: ReactElement; title: string; time: string; text: string }[] = [
    { id: "day", icon: <Swatch c="#f3e6c4" />, title: "Daylight", time: s ? (T(s.sunrise, s.sunset) ? `${T(s.sunrise, s.sunset)} · ${duration(s.dayLength)}` : s.polar === "day" ? "All day" : "None today") : "—", text: "The sun is above the horizon. The disc is painted from real sun times, so this grows in summer and shrinks in winter." },
    { id: "civil", icon: <Swatch c="#c7836a" />, title: "Twilight", time: s ? [T(s.civilDawn, s.sunrise), T(s.sunset, s.civilDusk)].filter(Boolean).join(" · ") || "None today" : "—", text: "The sun is just below the horizon (0–6°). Light enough to run or ski without a headlamp." },
    { id: "astro", icon: <Swatch c="#2b4a52" />, title: "Deep twilight", time: s ? [T(s.astroDawn, s.civilDawn), T(s.civilDusk, s.astroDusk)].filter(Boolean).join(" · ") || "None today" : "—", text: "The sun is 6–18° below. The sky is faintly lit, and stars appear as it ends." },
    { id: "night", icon: <Swatch c="#07150f" />, title: "Night", time: s ? T(s.astroDusk, s.astroDawn) ?? (s.polar === "night" ? "All day" : "Never fully dark") : "—", text: "Full dark, at the bottom of the dial around midnight." },
    { id: "sun", icon: <Dot c="#d9a943" />, title: "Sunrise and sunset", time: s ? [s.sunrise, s.sunset].map((m) => (m == null ? "—" : hm(m))).join(" · ") : "—", text: "The gold dots on the edge of the sky." },
    { id: "sleep", icon: <Arc c="#7a84cf" />, title: "Sleep", time: `${hm(sleep[0])}–${hm(sleep[1])} · ${duration(span(sleep[0], sleep[1]))}`, text: "One unbroken band on the outer ring. Change it with Edit." },
    { id: "plan", icon: <Beads />, title: "Plan beads", time: "25 minutes each, then 5 to rest", text: "Each bead is a session. Faded means planned, solid means done, hollow means open. Tap a bead to choose what it’s for." },
    { id: "done", icon: <Arc c="#2e9b85" r={9} />, title: "Done ring", time: "Today", text: "The inner ring shows each session you finished, at the time you did it." },
    { id: "now", icon: <Hand />, title: "Now", time: hm(now), text: "The sun travels with the time by day; a soft light shows it at night. The line crosses both rings." },
    { id: "pomo", icon: <Dot c={actColour} />, title: "Pomodoro", time: "25 minutes", text: "Tap the centre to start or pause. The small hand counts the minutes; you’ll hear a chime at the end if the app is open." },
  ];
  return (
    <>
      <p className="note" style={{ fontSize: 15, marginTop: 4 }}>{place ? `The middle is the sky over ${place} today. The rings are your plan and what you did.` : "Set your location in Settings to paint your real sky."}</p>
      <div className="card" style={{ marginTop: 12 }}>
        {rows.map((r, i) => (
          <div key={r.id} className={focus === r.id ? "row pop" : "row rise"} style={{ alignItems: "flex-start", background: focus === r.id ? "var(--fill)" : undefined, animationDelay: `${0.04 + i * 0.03}s` }}>
            <svg aria-hidden="true" width="34" height="34" viewBox="0 0 34 34" style={{ flex: "none", marginTop: 2 }}>
              <circle cx="17" cy="17" r="16" fill="#e6eee7" />
              {r.icon}
            </svg>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "baseline", flexWrap: "wrap" }}>
                <span style={{ fontWeight: 600 }}>{r.title}</span>
                <span className="small muted" style={{ fontVariantNumeric: "tabular-nums" }}>{r.time}</span>
              </div>
              <div className="muted" style={{ fontSize: 15, lineHeight: 1.35 }}>{r.text}</div>
            </div>
          </div>
        ))}
      </div>
      <p className="note">Sun times are calculated on this device by an astronomy engine for your location. Tap any shade on the dial to jump here.</p>
    </>
  );
}

const Swatch = ({ c }: { c: string }) => <path d="M17 17 L17 3 A14 14 0 0 1 31 17 Z" fill={c} stroke="rgba(20,45,36,0.3)" />;
const Dot = ({ c }: { c: string }) => <circle cx="17" cy="17" r="6" fill={c} />;
const Arc = ({ c, r = 12 }: { c: string; r?: number }) => <path d={`M${17 - r} 21 A${r} ${r} 0 0 0 ${17 + r} 21`} fill="none" stroke={c} strokeWidth="5" strokeLinecap="round" />;
const Beads = () => <><circle cx="8" cy="13" r="3" fill="#2e9b85" /><circle cx="17" cy="8" r="3" fill="#2e9b85" opacity="0.5" /><circle cx="26" cy="13" r="3" fill="none" stroke="rgba(20,45,36,0.4)" strokeWidth="1.5" /></>;
const Hand = () => <><path d="M17 17 L26 8" stroke="#142d24" strokeWidth="2" /><circle cx="26" cy="8" r="2.5" fill="#142d24" /></>;
