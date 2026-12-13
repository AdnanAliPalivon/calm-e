import { useEffect, useState } from "react";
import { localTz, minuteIn, todayIn } from "./model";
import type { DateKey } from "@/engines/types";

/** The current minute and date at the user's place, refreshed every 15 seconds and on return to the app. */
export function useClock(tz: string | undefined): { now: number; today: DateKey; tz: string } {
  const zone = tz || localTz();
  const read = () => ({ now: minuteIn(zone), today: todayIn(zone) });
  const [c, setC] = useState(read);
  useEffect(() => {
    const tick = () => setC((p) => { const n = read(); return n.now === p.now && n.today === p.today ? p : n; });
    tick();
    const iv = window.setInterval(tick, 15000);
    document.addEventListener("visibilitychange", tick);
    return () => { window.clearInterval(iv); document.removeEventListener("visibilitychange", tick); };
  }, [zone]);
  return { ...c, tz: zone };
}
