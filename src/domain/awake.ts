/** Keep the screen on while a focus session runs (Screen Wake Lock API, Safari 16.4+). */
type Sentinel = { release: () => Promise<void> };
let lock: Sentinel | null = null, want = false;

async function grab() {
  const wl = (navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Sentinel> } }).wakeLock;
  if (!want || lock || !wl || document.hidden) return;
  try { lock = await wl.request("screen"); (lock as unknown as EventTarget).addEventListener?.("release", () => { lock = null; }); } catch { lock = null; }
}
if (typeof document !== "undefined") document.addEventListener("visibilitychange", () => { if (!document.hidden) void grab(); });

export function keepAwake(on: boolean) {
  want = on;
  if (on) void grab();
  else { void lock?.release().catch(() => {}); lock = null; }
}
