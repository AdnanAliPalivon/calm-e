/**
 * A slider with two handles over a stretch of the day. Values are minutes on
 * the track (0 = the track's first minute); `from` says which clock minute
 * that is, so a track can cross midnight (sleep runs evening to morning).
 */
import { useRef, type KeyboardEvent, type PointerEvent } from "react";
import { hm } from "@/domain/model";

export interface RangeProps {
  label: string;
  /** clock minute at the left end of the track */
  from: number;
  /** track length in minutes */
  length: number;
  step: number;
  minGap: number;
  a: number;
  b: number;
  colour: string;
  ticks: number[];
  onChange: (a: number, b: number) => void;
}

export const toClock = (from: number, v: number) => (((from + v) % 1440) + 1440) % 1440;
export const toTrack = (from: number, clock: number, length: number) => {
  const v = (((clock - from) % 1440) + 1440) % 1440;
  return Math.min(length, v);
};

export function Range(p: RangeProps) {
  const track = useRef<HTMLDivElement>(null);
  const drag = useRef<0 | 1 | null>(null);
  const snap = (v: number) => Math.round(v / p.step) * p.step;
  const set = (which: 0 | 1, v: number) => {
    v = snap(Math.max(0, Math.min(p.length, v)));
    if (which === 0) p.onChange(Math.min(v, p.b - p.minGap), p.b);
    else p.onChange(p.a, Math.max(v, p.a + p.minGap));
  };
  const valueAt = (x: number) => {
    const r = track.current!.getBoundingClientRect();
    return ((x - r.left) / r.width) * p.length;
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    const v = valueAt(e.clientX);
    const which: 0 | 1 = Math.abs(v - p.a) <= Math.abs(v - p.b) ? 0 : 1;
    drag.current = which;
    e.currentTarget.setPointerCapture(e.pointerId);
    set(which, v);
    (e.currentTarget.querySelectorAll<HTMLElement>("[role=slider]")[which])?.focus({ preventScroll: true });
  };
  const move = (e: PointerEvent<HTMLDivElement>) => { if (drag.current != null) set(drag.current, valueAt(e.clientX)); };
  const up = () => { drag.current = null; };
  const key = (which: 0 | 1) => (e: KeyboardEvent) => {
    const v = which ? p.b : p.a;
    const by = e.key === "ArrowLeft" || e.key === "ArrowDown" ? -p.step : e.key === "ArrowRight" || e.key === "ArrowUp" ? p.step : e.key === "PageDown" ? -60 : e.key === "PageUp" ? 60 : 0;
    if (!by) return;
    e.preventDefault();
    set(which, v + by);
  };
  const pct = (v: number) => `${(v / p.length) * 100}%`;
  const names = [`${p.label} starts`, `${p.label} ends`];
  return (
    <div className="range" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
      <div className="range-track" ref={track}>
        <div className="range-fill" style={{ left: pct(p.a), width: pct(p.b - p.a), background: p.colour }} />
        {[p.a, p.b].map((v, i) => (
          <div
            key={i}
            className="range-thumb"
            role="slider"
            tabIndex={0}
            aria-label={names[i]}
            aria-valuemin={0}
            aria-valuemax={p.length}
            aria-valuenow={v}
            aria-valuetext={hm(toClock(p.from, v))}
            onKeyDown={key(i as 0 | 1)}
            style={{ left: pct(v), borderColor: p.colour }}
          >
            <span className="range-tip">{hm(toClock(p.from, v))}</span>
          </div>
        ))}
      </div>
      <div className="range-ticks" aria-hidden="true">
        {p.ticks.map((t) => <span key={t} style={{ left: pct(t) }}>{hm(toClock(p.from, t)).slice(0, 2)}</span>)}
      </div>
    </div>
  );
}
