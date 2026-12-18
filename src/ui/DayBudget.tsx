/**
 * Your 24 hours: when you wake, then how long you sleep, work and play.
 * Each part is one plain slider for its length. Changing one takes the time
 * from the next, so they always add up to 24 hours. Free time after waking,
 * before work, is set on the dial and kept here.
 */
import type { CSSProperties, ReactNode } from "react";
import { duration, hm, morningLen, playLen, playSlots, setLength, setWake, sleepLen, workLen, workSlots, PART, type Settings, type ThemeId } from "@/domain/model";

type Part = "sleep" | "work" | "play";

function Row({ label, colour, value, min, max, text, detail, onChange, children }: {
  label: string; colour: string; value: number; min: number; max: number; text: string; detail: string; onChange: (v: number) => void; children?: ReactNode;
}) {
  const id = `len-${label.toLowerCase().replace(/\W/g, "")}`;
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return (
    <div className="bud">
      <div className="bud-head">
        <span className="bud-dot" style={{ background: colour }} />
        <label className="bud-name" htmlFor={id}>{label}</label>
        <span className="bud-len">{text}</span>
      </div>
      <input id={id} type="range" className="bud-range" min={min} max={max} step={15} value={value} aria-valuetext={text}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--c": colour, "--p": `${pct}%` } as CSSProperties} />
      <div className="bud-note">{detail}</div>
      {children}
    </div>
  );
}

export function DayBudget({ s, theme, onChange }: { s: Settings; theme: ThemeId; onChange: (s: Settings) => void }) {
  const c = PART[theme], sl = sleepLen(s), wl = workLen(s), pl = playLen(s);
  const np = playSlots(s).length, nw = workSlots(s).length;
  const len = (p: Part) => (v: number) => onChange(setLength(s, p, v));
  const beads = (n: number) => `${n} ${n === 1 ? "bead" : "beads"} of 25 min`;
  // The ribbon starts at wake-up, so the day reads left to right in order.
  const am = morningLen(s);
  const parts: [string, number, string, number][] = [
    ...(am ? [["Free", am, c.play, s.sleepEnd]] as [string, number, string, number][] : []),
    ["Work", wl, c.work, s.workStart], ["Play", pl - am, c.play, s.playStart], ["Sleep", sl, c.sleep, s.sleepStart]];
  return (
    <div className="budget">
      <div className="bud-sum" role="img" aria-label={`Sleep ${duration(sl)}, work ${duration(wl)}, play ${duration(pl)}: 24 hours`}>
        <div className="bud-ribbon">
          {parts.map(([n, l, col]) => <span key={n} style={{ flex: Math.max(l, 1), background: col }}>{l >= 150 ? n : ""}</span>)}
        </div>
        <div className="bud-marks" aria-hidden="true">
          {parts.map(([n, l, , at]) => <span key={n} style={{ flex: Math.max(l, 1) }}>{hm(at)}</span>)}
          <span className="last">{hm(s.sleepEnd)}</span>
        </div>
        <div className="bud-total">{duration(sl)} sleep + {duration(wl)} work + {duration(pl)} play = <b>24 h</b></div>
      </div>

      <Row label="Wake up" colour="#f2b84b" value={s.sleepEnd} min={0} max={1425} text={hm(s.sleepEnd)} detail="Moves your whole day; the lengths stay the same." onChange={(v) => onChange(setWake(s, v))} />
      <Row label="Sleep" colour={c.sleep} value={sl} min={180} max={840} text={duration(sl)} detail={`Bed ${hm(s.sleepStart)} → wake ${hm(s.sleepEnd)}`} onChange={len("sleep")} />
      <Row label="Work" colour={c.work} value={wl} min={0} max={1440 - sl - 30} text={duration(wl)} detail={`${hm(s.workStart)} → ${hm(s.playStart)}${s.workBeads ? ` · ${beads(nw)}` : ""}`} onChange={len("work")}>
        <button type="button" role="switch" aria-checked={s.workBeads} className="bud-switch switch-row press" onClick={() => onChange({ ...s, workBeads: !s.workBeads })}>
          <span className="switch" aria-hidden="true"><span /></span>Beads in work time
        </button>
      </Row>
      <Row label="Play" colour={c.play} value={pl} min={30} max={1440 - sl} text={duration(pl)} detail={`${am ? `${hm(s.sleepEnd)} → ${hm(s.workStart)} and ` : ""}${hm(s.playStart)} → ${hm(s.sleepStart)} · ${beads(np)}`} onChange={len("play")} />
    </div>
  );
}
