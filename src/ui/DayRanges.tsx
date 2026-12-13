import { Range, toClock, toTrack } from "@/ui/Range";
import { actColour, duration, slotStarts, span, SLEEP_K, type Settings, type ThemeId } from "@/domain/model";

const SLEEP_FROM = 18 * 60, SLEEP_LEN = 20 * 60;
type P = { s: Settings; theme: ThemeId; onChange: (patch: Partial<Settings>) => void };

/** Bedtime and wake-up on one slider, evening to the next afternoon. */
export function SleepRange({ s, theme, onChange }: P) {
  const a = toTrack(SLEEP_FROM, s.sleepStart, SLEEP_LEN);
  const b = Math.max(a + 60, toTrack(SLEEP_FROM, s.sleepEnd, SLEEP_LEN));
  return (
    <>
      <div className="range-head"><span>Sleep</span><span className="muted">{duration(span(s.sleepStart, s.sleepEnd))}</span></div>
      <Range label="Sleep" from={SLEEP_FROM} length={SLEEP_LEN} step={15} minGap={180} a={a} b={b} colour={actColour(theme, SLEEP_K)} ticks={[0, 240, 480, 720, 960, 1200]}
        onChange={(x, y) => onChange({ sleepStart: toClock(SLEEP_FROM, x), sleepEnd: toClock(SLEEP_FROM, y) })} />
    </>
  );
}

/** When play starts and ends, over the whole day. */
export function PlayRange({ s, theme, onChange }: P) {
  const n = slotStarts(s).length;
  return (
    <>
      <div className="range-head"><span>Play</span><span className="muted">{n} {n === 1 ? "session" : "sessions"} of 25 min</span></div>
      <Range label="Play" from={0} length={1440} step={30} minGap={30} a={s.playStart} b={s.playEnd} colour={actColour(theme, 0)} ticks={[0, 360, 720, 1080, 1440]}
        onChange={(x, y) => onChange({ playStart: x, playEnd: y })} />
    </>
  );
}

/** Sleep and play as two sliders with two handles each. */
export function DayRanges(p: P) {
  return (
    <div className="ranges">
      <SleepRange {...p} />
      <div style={{ height: 18 }} />
      <PlayRange {...p} />
    </div>
  );
}
