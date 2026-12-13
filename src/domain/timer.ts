/**
 * The 25-minute pomodoro. It keeps the moment it will end, not a countdown,
 * so it stays right after a reload, a locked phone or a sleeping laptop.
 */
import { createContext, useContext, useEffect, useState } from "react";
import { haptic } from "@/ui/haptic";
import { keepAwake } from "./awake";
import { getData, isLocked, update, useLock } from "./store";
import { minuteIn, todayIn, type Pomodoro } from "./model";

export const TOTAL = 25 * 60000;
const TKEY = "calme:timer";

export interface TimerState {
  act: string;
  slot: number | null;
  /** when running: the instant it ends */
  endsAt: number | null;
  /** when paused: milliseconds left */
  left: number;
  /** ms epoch of the last finish, for the "done" message */
  finishedAt: number | null;
}

const fresh = (act = "focus", slot: number | null = null): TimerState => ({ act, slot, endsAt: null, left: TOTAL, finishedAt: null });

function load(): TimerState {
  try {
    const t = JSON.parse(localStorage.getItem(TKEY) || "null");
    if (t && typeof t.act === "string" && typeof t.left === "number") return { act: t.act, slot: typeof t.slot === "number" ? t.slot : null, endsAt: typeof t.endsAt === "number" ? t.endsAt : null, left: Math.max(0, Math.min(TOTAL, t.left)), finishedAt: typeof t.finishedAt === "number" ? t.finishedAt : null };
  } catch {
    /* fall through */
  }
  return fresh();
}

function store(t: TimerState) {
  try {
    localStorage.setItem(TKEY, JSON.stringify(t));
  } catch {
    /* storage full or blocked: the timer still runs for this visit */
  }
}

function chime() {
  try {
    const A = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new A();
    [0, 0.18, 0.36].forEach((d, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = [660, 880, 990][i];
      g.gain.setValueAtTime(0.0001, ctx.currentTime + d);
      g.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + d + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.5);
      o.connect(g).connect(ctx.destination);
      o.start(ctx.currentTime + d);
      o.stop(ctx.currentTime + d + 0.55);
    });
  } catch {
    /* no audio */
  }
  try {
    haptic([120, 80, 120]);
  } catch {
    /* no vibration */
  }
}

/** Log a finished session. Pure enough to test: returns the entry it added. */
export function logFinished(t: TimerState, endsAt: number): Pomodoro {
  const tz = getData().settings.location?.tz ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const start = new Date(endsAt - TOTAL);
  const entry: Pomodoro = { date: todayIn(tz, start), at: minuteIn(tz, start), act: t.act, slot: t.slot };
  update((d) => ({ ...d, log: [...d.log, entry] }));
  return entry;
}

/** The one timer for the app; App owns it so a session can finish on any screen. */
export function useTimerEngine() {
  const [t, setT] = useState<TimerState>(load);
  const [now, setNow] = useState(() => Date.now());
  const lk = useLock();
  const [ended, setEnded] = useState<{ act: string; at: number } | null>(null);
  const set = (next: TimerState) => {
    store(next);
    setT(next);
  };

  useEffect(() => { keepAwake(t.endsAt != null); }, [t.endsAt]);
  useEffect(() => {
    if (t.endsAt == null) return;
    const iv = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(iv);
  }, [t.endsAt]);

  useEffect(() => {
    // While the journal is locked nothing can be written; the session is logged once it opens.
    if (t.endsAt != null && now >= t.endsAt && !isLocked()) {
      logFinished(t, t.endsAt);
      chime();
      setEnded({ act: t.act, at: Date.now() });
      set({ ...fresh(t.act, null), finishedAt: Date.now() });
    }
  }, [now, t, lk.state]);

  useEffect(() => {
    const onStore = (e: StorageEvent) => { if (e.key === TKEY) setT(load()); };
    window.addEventListener("storage", onStore);
    return () => window.removeEventListener("storage", onStore);
  }, []);

  const running = t.endsAt != null;
  const left = running ? Math.max(0, (t.endsAt as number) - now) : t.left;
  return {
    act: t.act,
    slot: t.slot,
    running,
    left,
    finishedAt: t.finishedAt,
    /** set when a session ends while the app is open, until dismissed */
    ended,
    dismiss: () => setEnded(null),
    start: () => { const n = Date.now(); setNow(n); set({ ...t, endsAt: n + t.left, finishedAt: null }); },
    pause: () => set({ ...t, endsAt: null, left }),
    reset: () => set(fresh(t.act, t.slot)),
    choose: (act: string, slot: number | null) => { if (!running) set({ ...t, act, slot, left: t.left === TOTAL ? TOTAL : t.left }); },
  };
}

export type Timer = ReturnType<typeof useTimerEngine>;
export const TimerContext = createContext<Timer | null>(null);
export function useTimer(): Timer {
  const t = useContext(TimerContext);
  if (!t) throw new Error("useTimer needs the app's TimerContext");
  return t;
}
