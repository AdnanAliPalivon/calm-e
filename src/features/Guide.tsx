import type { ReactElement, ReactNode } from "react";
import type { DaySky } from "@/engines/sky";
import { moonName } from "@/engines/sky";
import { moonPath } from "@/ui/Dial";
import { duration, hm, span } from "@/domain/model";

const T = (a: number | null, b: number | null) => (a != null && b != null ? `${hm(a)}–${hm(b)}` : null);

export interface GuideProps {
  sky: DaySky | null;
  place: string | null;
  now: number;
  sleep: [number, number];
  /** sleep and work time left after their breaks, if any are cut */
  net?: { sleep: number; work: number };
  work: [number, number];
  play: [number, number];
  colours: { sleep: string; work: string; play: string; act: string };
  moon: { phase: number; lit: number } | null;
}

/** What each part of the dial means, as small illustrated cards, with today's times from the engine. */
export function Guide({ sky: s, place, now, sleep, work, play, colours: c, moon, net }: GuideProps) {
  const cards: { key: string; art: ReactElement; title: string; time: string; text: string }[] = [
    { key: "now", art: <NowArt />, title: "Now", time: hm(now), text: "The dark line crosses both rings." },
    { key: "timer", art: <TimerArt colour={c.act} />, title: "Timer", time: "25 minutes", text: "Tap the centre to start or pause. The hand counts it down." },
    { key: "beads", art: <BeadsArt colour={c.play} />, title: "Beads", time: `Play ${hm(play[0])}–${hm(play[1])}`, text: "25 min each. Faded planned, solid done, dashed red missed." },
    { key: "done", art: <RingArt colour={c.act} inner />, title: "Done ring", time: "Today", text: "Each finished session, at the time you did it." },
    { key: "sleep", art: <RingArt colour={c.sleep} />, title: "Sleep", time: `${hm(sleep[0])}–${hm(sleep[1])} · ${duration(net?.sleep ?? span(sleep[0], sleep[1]))}`, text: "The band on the outer ring. Hold it, then drag an end to stretch it or the middle to move it. Tap it to cut a break; tap a break to close it." },
    { key: "work", art: <RingArt colour={c.work} thin />, title: "Work", time: `${hm(work[0])}–${hm(work[1])} · ${duration(net?.work ?? span(work[0], work[1]))}`, text: "Your working hours. Hold it to stretch, move or cut it, as with sleep. Shrinking either band leaves free time with beads. A break in work gets beads; all of work only if you turn them on." },
    { key: "sun", art: <SunArt />, title: "The sun", time: "By day", text: "Moves with the time. Brighter when it’s high." },
    { key: "moon", art: <MoonArt phase={moon?.phase ?? 135} />, title: moon ? moonName(moon.phase) : "The moon", time: moon ? `${Math.round(moon.lit * 100)}% lit tonight` : "By night", text: "Rides the clock hand while it’s up and the sky is dark, in its real phase." },
    { key: "rise", art: <EventArt rise />, title: "Sunrise", time: s?.sunrise != null ? hm(s.sunrise) : "—", text: "Gold marker with an up tick. Glows in the hour before." },
    { key: "set", art: <EventArt />, title: "Sunset", time: s?.sunset != null ? hm(s.sunset) : "—", text: "Amber marker with a down tick. Glows as it nears." },
    { key: "day", art: <SkyArt id="gd" from="#f7eed4" to="#efc07c" sun />, title: "Daylight", time: s ? (T(s.sunrise, s.sunset) ? `${T(s.sunrise, s.sunset)} · ${duration(s.dayLength)}` : s.polar === "day" ? "All day" : "None today") : "—", text: "The bright part of the sky disc. Grows in summer." },
    { key: "night", art: <SkyArt id="gn" from="#0b1e1b" to="#07150f" stars={6} />, title: "Night", time: s ? T(s.astroDusk, s.astroDawn) ?? (s.polar === "night" ? "All day" : "Never fully dark") : "—", text: "Full dark, at the bottom of the dial. A small star marks now when no moon is up." },
    { key: "civil", art: <SkyArt id="gc" from="#c7836a" to="#4a3f5c" horizon />, title: "Twilight", time: s ? [T(s.civilDawn, s.sunrise), T(s.sunset, s.civilDusk)].filter(Boolean).join(" · ") || "None today" : "—", text: "Sun just below the horizon. Light enough without a headlamp." },
    { key: "astro", art: <SkyArt id="ga" from="#2b4a52" to="#0f2423" stars={3} />, title: "Deep twilight", time: s ? [T(s.astroDawn, s.civilDawn), T(s.civilDusk, s.astroDusk)].filter(Boolean).join(" · ") || "None today" : "—", text: "Faint light; stars come out." },
  ];
  return (
    <>
      <p className="note" style={{ fontSize: 15, marginTop: 4 }}>{place ? `The sky over ${place} today, with your day around it.` : "Set your location in Settings to paint your real sky."}</p>
      <div className="guide-grid">
        {cards.map((g, i) => (
          <article key={g.key} className="guide-card rise" style={{ animationDelay: `${0.03 + i * 0.025}s` }}>
            <svg aria-hidden="true" width="44" height="44" viewBox="0 0 52 52" style={{ flex: "none" }}>{g.art}</svg>
            <div style={{ minWidth: 0 }}>
              <div className="guide-head"><h3>{g.title}</h3><span className="guide-time">{g.time}</span></div>
              <p>{g.text}</p>
            </div>
          </article>
        ))}
      </div>
      <p className="note">Sun and moon are calculated on this device by an astronomy engine for your location.</p>
    </>
  );
}

const Frame = ({ children }: { children: ReactNode }) => <><circle cx="26" cy="26" r="25" fill="#f1ece0" />{children}</>;
function SkyArt({ id, from, to, sun, horizon, stars = 0 }: { id: string; from: string; to: string; sun?: boolean; horizon?: boolean; stars?: number }) {
  return (
    <Frame>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient></defs>
      <path d="M26 30 L5 16 A24 24 0 0 1 47 16 Z" fill={`url(#${id})`} stroke="rgba(20,45,36,0.25)" />
      {sun && <circle cx="26" cy="12" r="4" fill="#fff4cc" stroke="#f0b53d" strokeWidth="1.4" />}
      {horizon && <path d="M11 18 Q26 10 41 18" fill="none" stroke="#f2b84b" strokeWidth="1.8" strokeLinecap="round" />}
      {Array.from({ length: stars }, (_, k) => <circle key={k} cx={15 + ((k * 7) % 22)} cy={10 + ((k * 5) % 10)} r="1" fill="#fff" />)}
    </Frame>
  );
}
function EventArt({ rise }: { rise?: boolean }) {
  const c = rise ? "#f2b84b" : "#ee8a5a";
  return (
    <Frame>
      <circle cx="26" cy="32" r="13" fill={c} opacity="0.25" />
      <path d="M8 32 H44" stroke="rgba(20,45,36,0.35)" strokeWidth="1.5" />
      <path d="M17 32 A9 9 0 0 1 35 32 Z" fill={c} />
      <path d={rise ? "M22 21 L26 15 L30 21" : "M22 15 L26 21 L30 15"} fill="none" stroke="#2a2112" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </Frame>
  );
}
const SunArt = () => (
  <Frame>
    <circle cx="26" cy="26" r="16" fill="#ffd36b" opacity="0.35" />
    {Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; return <line key={k} x1={26 + 10.5 * Math.sin(a)} y1={26 - 10.5 * Math.cos(a)} x2={26 + 14.5 * Math.sin(a)} y2={26 - 14.5 * Math.cos(a)} stroke="#f0b53d" strokeWidth="2" strokeLinecap="round" />; })}
    <circle cx="26" cy="26" r="7.5" fill="#fff4cc" stroke="#f0b53d" strokeWidth="2" />
  </Frame>
);
const MoonArt = ({ phase }: { phase: number }) => (
  <><circle cx="26" cy="26" r="25" fill="#16262d" /><circle cx="26" cy="26" r="16" fill="#2a3a44" /><path d={moonPath(26, 26, 16, phase)} fill="#eef1f4" /><circle cx="21" cy="21" r="2.6" fill="#c9d0d6" opacity="0.55" /><circle cx="31" cy="32" r="1.8" fill="#c9d0d6" opacity="0.5" /></>
);
const RingArt = ({ colour, thin, inner }: { colour: string; thin?: boolean; inner?: boolean }) => (
  <Frame>
    <circle cx="26" cy="26" r={inner ? 12 : 17} fill="none" stroke="rgba(20,45,36,0.1)" strokeWidth={inner ? 5 : 7} />
    <path d={inner ? "M14 26 A12 12 0 0 1 26 14" : "M10.5 34 A17 17 0 0 1 26 9"} fill="none" stroke={colour} strokeWidth={inner ? 5 : thin ? 4 : 7} strokeLinecap="round" />
    {inner && <circle cx="26" cy="26" r="6" fill="#0b1e1b" />}
  </Frame>
);
const BeadsArt = ({ colour }: { colour: string }) => (
  <Frame>
    <circle cx="13" cy="30" r="5" fill={colour} />
    <circle cx="26" cy="21" r="5" fill={colour} opacity="0.5" />
    <circle cx="39" cy="30" r="5" fill="#fbefe9" stroke="#d0644f" strokeWidth="1.6" strokeDasharray="2.6 2" />
    <circle cx="26" cy="39" r="5" fill="none" stroke="rgba(20,45,36,0.35)" strokeWidth="1.5" />
  </Frame>
);
const NowArt = () => (
  <Frame>
    <circle cx="26" cy="26" r="13" fill="#0b1e1b" />
    <path d="M34 18 L43 9" stroke="#142d24" strokeWidth="2.5" strokeLinecap="round" /><circle cx="43" cy="9" r="3" fill="#142d24" />
  </Frame>
);
const TimerArt = ({ colour }: { colour: string }) => (
  <Frame>
    <circle cx="26" cy="26" r="16" fill="#fffdf7" stroke="#7a5200" strokeWidth="2" />
    <path d="M26 26 L26 10 A16 16 0 0 1 41 22 Z" fill={colour} opacity="0.25" />
    <path d="M26 26 L38 18" stroke={colour} strokeWidth="2" strokeLinecap="round" /><circle cx="26" cy="26" r="2.4" fill={colour} />
  </Frame>
);
