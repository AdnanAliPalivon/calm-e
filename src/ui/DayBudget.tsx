/**
 * Sleep, work and play as three bars over the same 24 hours. They share their
 * edges (wake-up ends sleep and starts work, and so on), so moving one edge
 * gives time to one part and takes it from the next. Together they are always 24 hours.
 */
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { duration, hm, moveBoundary, PART, playLen, playSlots, sleepLen, workLen, workSlots, type Settings, type ThemeId } from "@/domain/model";

type Edge = "bed" | "wake" | "play";
const edgeAt = (s: Settings, e: Edge) => (e === "bed" ? s.sleepStart : e === "wake" ? s.sleepEnd : s.playStart);
const EDGE_NAME: Record<Edge, string> = { bed: "Bedtime", wake: "Wake-up", play: "Play starts" };

function Bar({ label, colour, from, to, len, s, onChange, note }: { label: string; colour: string; from: Edge; to: Edge; len: number; s: Settings; onChange: (s: Settings) => void; note: string }) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<Edge | null>(null);
  const a = edgeAt(s, from), b = edgeAt(s, to);
  const pos = (m: number, end = false) => (end && m === 0 ? 1 : m / 1440);
  const pieces = a < b || b === 0 ? [[a, b === 0 ? 1440 : b]] : [[a, 1440], [0, b]];
  const clockAt = (x: number) => { const r = track.current!.getBoundingClientRect(); return Math.max(0, Math.min(1, (x - r.left) / r.width)) * 1440; };
  const set = (e: Edge, m: number) => onChange(moveBoundary(s, e, m));
  const down = (ev: PointerEvent<HTMLDivElement>) => {
    const m = clockAt(ev.clientX);
    const da = Math.abs(m - a), db = Math.abs(m - (b === 0 ? 1440 : b));
    drag.current = da <= db ? from : to;
    ev.currentTarget.setPointerCapture(ev.pointerId);
    set(drag.current, m);
  };
  const move = (ev: PointerEvent<HTMLDivElement>) => { if (drag.current) set(drag.current, clockAt(ev.clientX)); };
  const key = (e: Edge) => (ev: KeyboardEvent) => {
    const by = ev.key === "ArrowLeft" || ev.key === "ArrowDown" ? -15 : ev.key === "ArrowRight" || ev.key === "ArrowUp" ? 15 : 0;
    if (!by) return;
    ev.preventDefault();
    set(e, edgeAt(s, e) + by);
  };
  return (
    <div className="bud">
      <div className="bud-head">
        <span className="bud-dot" style={{ background: colour }} />
        <span className="bud-name">{label}</span>
        <span className="bud-time">{hm(a)}–{hm(b)}</span>
        <span className="bud-len">{duration(len)}</span>
      </div>
      <div className="bud-hit" onPointerDown={down} onPointerMove={move} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)}>
        <div className="bud-track" ref={track}>
          {pieces.map(([x, y], i) => <div key={i} className="bud-fill" style={{ left: `${(x / 1440) * 100}%`, width: `${((y - x) / 1440) * 100}%`, background: colour }} />)}
          {([[from, a, false], [to, b, true]] as const).map(([e, m, end]) => (
            <div key={e} className="bud-thumb" role="slider" tabIndex={0} aria-label={`${label}: ${EDGE_NAME[e]}`} aria-valuemin={0} aria-valuemax={1439} aria-valuenow={m} aria-valuetext={hm(m)}
              onKeyDown={key(e)} style={{ left: `${pos(m, end) * 100}%`, borderColor: colour }} />
          ))}
        </div>
      </div>
      <div className="bud-note">{note}</div>
    </div>
  );
}

export function DayBudget({ s, theme, onChange }: { s: Settings; theme: ThemeId; onChange: (s: Settings) => void }) {
  const c = PART[theme], sl = sleepLen(s), wl = workLen(s), pl = playLen(s);
  const np = playSlots(s).length, nw = workSlots(s).length;
  const seg = (len: number, colour: string, name: string) => <span title={name} style={{ flex: len, background: colour }} />;
  return (
    <div className="budget">
      <div className="bud-sum" role="img" aria-label={`Sleep ${duration(sl)}, work ${duration(wl)}, play ${duration(pl)}: 24 hours`}>
        <div className="bud-ribbon">{seg(sl, c.sleep, "Sleep")}{seg(wl, c.work, "Work")}{seg(pl, c.play, "Play")}</div>
        <div className="bud-total"><b>{duration(sl)}</b> + <b>{duration(wl)}</b> + <b>{duration(pl)}</b> = 24 h</div>
      </div>
      <Bar label="Sleep" colour={c.sleep} from="bed" to="wake" len={sl} s={s} onChange={onChange} note="At least 3 hours." />
      <Bar label="Work" colour={c.work} from="wake" to="play" len={wl} s={s} onChange={onChange} note={s.workBeads ? `${nw} ${nw === 1 ? "bead" : "beads"} of 25 min` : "No beads. Turn on work beads in Settings."} />
      <Bar label="Play" colour={c.play} from="play" to="bed" len={pl} s={s} onChange={onChange} note={`${np} ${np === 1 ? "bead" : "beads"} of 25 min`} />
      <div className="bud-ticks" aria-hidden="true">{["00", "06", "12", "18", "24"].map((t) => <span key={t}>{t}</span>)}</div>
    </div>
  );
}
