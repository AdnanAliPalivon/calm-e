/**
 * Dictation with the browser's speech recognition. Words show while you speak.
 * Safari on iPhone ends a session by itself after a pause in speech and can
 * repeat words it already sent; both are handled here so dictation simply
 * carries on until you pause it.
 */
import { useEffect, useRef, useState } from "react";

type Result = ArrayLike<{ transcript: string }> & { isFinal: boolean };
type SR = { lang: string; continuous: boolean; interimResults: boolean; onresult: (e: { results: ArrayLike<Result> }) => void; onerror: (e: { error?: string }) => void; onend: () => void; start: () => void; stop: () => void };

/** What a session has heard so far, final and in-progress words together, without repeats. */
export function heard(results: ArrayLike<Result>): string {
  const parts: string[] = [];
  for (let i = 0; i < results.length; i++) {
    const t = results[i][0].transcript.trim();
    if (!t) continue;
    const prev = parts[parts.length - 1]?.toLowerCase();
    if (prev && t.toLowerCase().startsWith(prev)) parts[parts.length - 1] = t; // a growing repeat
    else if (prev && prev.startsWith(t.toLowerCase())) continue; // an older, shorter repeat
    else parts.push(t);
  }
  return parts.join(" ").replace(/\s+/g, " ");
}
const join = (a: string, b: string) => (a.trim() && b ? `${a.trim()} ${b}` : a.trim() || b);

export function useDictation(text: string, setText: (t: string) => void) {
  const [listening, setListening] = useState(false);
  const [msg, setMsg] = useState("");
  const rec = useRef<SR | null>(null);
  const want = useRef(false);
  const latest = useRef(text);
  latest.current = text;
  const restarts = useRef(0);
  useEffect(() => () => { want.current = false; try { rec.current?.stop(); } catch { /* already stopped */ } }, []);

  const begin = () => {
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Ctor) { want.current = false; setMsg("Dictation isn’t available in this browser. Use the mic on your iPhone keyboard instead."); return; }
    try {
      const base = latest.current;
      const r = new Ctor();
      r.lang = navigator.language || "en-US"; r.continuous = true; r.interimResults = true;
      r.onresult = (ev) => { if (rec.current === r) setText(join(base, heard(ev.results))); };
      r.onerror = (ev) => {
        if (rec.current !== r) return;
        if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed" || ev?.error === "audio-capture") {
          want.current = false;
          setMsg("Couldn’t hear you: the microphone is blocked. Allow it for this site in Settings, or type instead.");
        }
        // other errors (no speech, network blips) end the session; onend decides whether to carry on
      };
      // A stopped session can report its end after a new one has started: only the current one counts.
      r.onend = () => {
        if (rec.current !== r) return;
        rec.current = null;
        if (want.current && restarts.current < 60) { restarts.current++; begin(); return; }
        want.current = false;
        setListening(false);
      };
      rec.current = r;
      r.start();
      setListening(true);
      setMsg("Listening… your words appear as you speak.");
    } catch {
      rec.current = null; want.current = false; setListening(false);
      setMsg("The microphone isn’t available here. Type instead.");
    }
  };

  const stop = (note = "") => {
    want.current = false;
    const r = rec.current; rec.current = null;
    try { r?.stop(); } catch { /* already stopped */ }
    setListening(false);
    setMsg(note);
  };

  const toggle = () => {
    if (listening) { stop("Paused. Tap the mic to carry on."); return; }
    want.current = true; restarts.current = 0;
    begin();
  };
  return { listening, msg, setMsg, toggle, stop };
}
