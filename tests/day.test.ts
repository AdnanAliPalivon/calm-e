import { describe, expect, it } from "vitest";
import { beadsOn, cutBand, defaults, dragBand, dragBreak, joinBreak, netLen, span, setLength, setWake, workOnPeak, moveBoundary, playLen, playSlots, sanitize, setBead, sleepLen, slotStarts, windowSlots, workLen, workedDays, workSlots, type Data } from "@/domain/model";
import { moonAltitude, moonName, moonNow, moonShows } from "@/engines/sky";

const base = () => defaults().settings;
const total = (s: ReturnType<typeof base>) => sleepLen(s) + workLen(s) + playLen(s);

describe("the day is sleep, work and play, always 24 hours", () => {
  it("starts at 24 hours", () => expect(total(base())).toBe(1440));
  it("moving bedtime later takes from sleep and gives to play", () => {
    const s = moveBoundary(base(), "bed", 23 * 60 + 30);
    expect(s.sleepStart).toBe(1410);
    expect(playLen(s)).toBe(playLen(base()) + 60);
    expect(sleepLen(s)).toBe(sleepLen(base()) - 60);
    expect(total(s)).toBe(1440);
  });
  it("can't give sleep and play 24 hours each", () => {
    let s = base();
    for (const m of [0, 300, 600, 900, 1200, 1439]) for (const w of ["bed", "wake", "play"] as const) { s = moveBoundary(s, w, m); expect(total(s)).toBe(1440); }
    expect(sleepLen(s)).toBeGreaterThanOrEqual(180);
    expect(playLen(s)).toBeGreaterThanOrEqual(30);
    expect(sleepLen(s) + playLen(s)).toBeLessThanOrEqual(1440);
  });
  it("won't push bedtime into wake-up", () => {
    const s = moveBoundary(base(), "bed", 300);
    expect(sleepLen(s)).toBeGreaterThanOrEqual(180);
    expect(total(s)).toBe(1440);
  });
  it("cleans stored settings into a 24-hour day", () => {
    const d = sanitize({ settings: { sleepStart: 1350, sleepEnd: 360, playStart: 1400, playEnd: 1440 } });
    expect(total(d.settings)).toBe(1440);
    expect(d.settings.playEnd).toBe(d.settings.sleepStart);
  });
});

describe("beads", () => {
  it("fit 25-minute sessions across midnight", () => expect(windowSlots(1380, 60)).toEqual([1380, 1410, 0, 30]));
  it("are play only unless work beads are on", () => {
    const s = base();
    expect(workSlots(s)).toEqual([]);
    expect(slotStarts(s)).toEqual(playSlots(s));
    expect(slotStarts({ ...s, workBeads: true }).length).toBeGreaterThan(playSlots(s).length);
  });
  it("can be done, missed, or cleared", () => {
    let d: Data = { ...defaults(), plan: { 1050: "guitar" } };
    d = setBead(d, "2026-12-13", 1050, "guitar", "missed");
    expect(beadsOn(d, "2026-12-13", "2026-12-13")[0].state).toBe("missed");
    d = setBead(d, "2026-12-13", 1050, "guitar", "done");
    expect(beadsOn(d, "2026-12-13", "2026-12-13")[0].state).toBe("done");
    expect(d.missed["2026-12-13"]).toEqual([]);
    d = setBead(d, "2026-12-13", 1050, "guitar", null);
    expect(beadsOn(d, "2026-12-13", "2026-12-13")[0].state).toBe(null);
  });
});

describe("peaks", () => {
  it("count ticked days and days its activity got done", () => {
    const p = { id: "p", name: "Spring marathon", date: "2027-04-19", set: "2026-12-01", days: ["2026-12-02"], act: "run" } as const;
    const d = { log: [{ date: "2026-12-05", at: 1050, act: "run", slot: 1050 }, { date: "2026-12-05", at: 1080, act: "run", slot: 1080 }, { date: "2026-12-06", at: 1050, act: "guitar", slot: 1050 }] } as Pick<Data, "log">;
    expect([...workedDays(d, { ...p, days: [...p.days] })].sort()).toEqual(["2026-12-02", "2026-12-05"]);
  });
});

describe("moon", () => {
  it("is full on 25 January 2024 at 17:54 UTC", () => {
    const m = moonNow(new Date(Date.UTC(2024, 0, 25, 17, 54)));
    expect(Math.abs(m.phase - 180)).toBeLessThan(1);
    expect(m.lit).toBeGreaterThan(0.99);
    expect(moonName(m.phase)).toBe("Full moon");
  });
  it("names the phases", () => {
    expect(moonName(0)).toBe("New moon");
    expect(moonName(45)).toBe("Waxing crescent");
    expect(moonName(90)).toBe("First quarter");
    expect(moonName(300)).toBe("Waning crescent");
  });
});

describe("the day editor: wake-up and three lengths", () => {
  const base = defaults().settings; // sleep 22:30–06:00, work 06:00–17:30, play 17:30–22:30
  const total = (s: typeof base) => sleepLen(s) + workLen(s) + playLen(s);
  it("longer sleep comes out of play, and bedtime moves earlier", () => {
    const s = setLength(base, "sleep", 9 * 60);
    expect([sleepLen(s), workLen(s), playLen(s), s.sleepStart, s.sleepEnd]).toEqual([540, 690, 210, 1260, 360]);
    expect(total(s)).toBe(1440);
  });
  it("when play is down to 30 min, more sleep comes out of work", () => {
    const s = setLength(base, "sleep", 14 * 60);
    expect(playLen(s)).toBe(30);
    expect(total(s)).toBe(1440);
    expect(sleepLen(setLength(base, "sleep", 20 * 60))).toBe(14 * 60);
  });
  it("work and play trade with each other, sleep stays", () => {
    const w = setLength(base, "work", 8 * 60);
    expect([sleepLen(w), workLen(w), playLen(w)]).toEqual([450, 480, 510]);
    const p = setLength(base, "play", 60);
    expect([sleepLen(p), workLen(p), playLen(p)]).toEqual([450, 930, 60]);
    expect(playLen(setLength(base, "play", 0))).toBe(30);
  });
  it("sleep can start before midnight, at midnight or after", () => {
    for (const bed of [21 * 60, 0, 90]) {
      const s = setWake(setLength(base, "sleep", 8 * 60), (bed + 480) % 1440);
      expect(s.sleepStart).toBe(bed);
      expect(total(s)).toBe(1440);
    }
  });
  it("moving wake-up moves the whole day and keeps the lengths", () => {
    const s = setWake(base, 7 * 60);
    expect([s.sleepEnd, s.playStart, s.sleepStart, s.playEnd]).toEqual([420, 1110, 1410, 1410]);
  });
});

describe("working on a peak linked to an activity", () => {
  const day = "2026-12-13" as const;
  const base = (): Data => ({ ...defaults(), plan: { 1050: "run", 1080: "run", 1140: "guitar" }, peaks: [{ id: "p", name: "Marathon", date: "2027-04-19", set: "2026-10-01", days: [], act: "run" }] });
  it("marks the next open bead of that activity done, so the dial and history show it", () => {
    const d = workOnPeak(base(), "p", day, 1000);
    expect(beadsOn(d, day, day).filter((b) => b.state === "done").map((b) => b.m)).toEqual([1050]);
    expect(workedDays(d, d.peaks[0]).has(day)).toBe(true);
    const d2 = workOnPeak(d, "p", day, 1100);
    expect(beadsOn(d2, day, day).filter((b) => b.state === "done").map((b) => b.m)).toEqual([1050]);
  });
  it("logs a session when no bead of it is planned", () => {
    const d = workOnPeak({ ...base(), plan: {} }, "p", day, 600);
    expect(d.log).toEqual([{ date: day, at: 600, act: "run", slot: null }]);
  });
  it("a peak with no activity is just ticked, and ticks off again", () => {
    const d0 = { ...base(), peaks: [{ ...base().peaks[0], act: null }] };
    const d = workOnPeak(d0, "p", day, 600);
    expect(d.peaks[0].days).toEqual([day]);
    expect(workOnPeak(d, "p", day, 600).peaks[0].days).toEqual([]);
  });
});

describe("when the moon is drawn", () => {
  const seattle = { name: "Seattle", lat: 47.6062, lon: -122.3321, tz: "America/Los_Angeles" };
  it("a full moon is up at midnight and down at mid-morning", () => {
    expect(moonAltitude(new Date("2024-01-26T08:00:00Z"), seattle)).toBeGreaterThan(20); // 00:00 local
    expect(moonAltitude(new Date("2024-01-25T18:30:00Z"), seattle)).toBeLessThan(0); // 10:30 local
  });
  it("shows only when it is up and the sun is down", () => {
    expect(moonShows(30, -12)).toBe(true);
    expect(moonShows(30, 15)).toBe(false);
    expect(moonShows(-5, -30)).toBe(false);
  });
});

describe("dragging the sleep and work bands on the dial", () => {
  // defaults: bed 22:30, wake 06:00, work 06:00–17:30 (touching sleep), free 17:30–22:30
  const free = (s: ReturnType<typeof base>) => [span(s.sleepEnd, s.workStart), span(s.playStart, s.sleepStart)];
  it("shrinking sleep from wake-up leaves free time with beads; work stays put", () => {
    const s = dragBand(base(), "sleep", "end", -60);
    expect([s.sleepStart, s.sleepEnd, s.workStart, s.playStart]).toEqual([1350, 300, 360, 1050]);
    expect(free(s)).toEqual([60, 300]);
    expect(slotStarts(s)).toEqual(expect.arrayContaining([300, 330]));
    expect(total(s)).toBe(1440);
  });
  it("shrinking work from its start leaves free time too; sleep stays put", () => {
    const s = dragBand(base(), "work", "start", 90);
    expect([s.sleepEnd, s.workStart, s.playStart]).toEqual([360, 450, 1050]);
    expect(slotStarts(s)).toEqual(expect.arrayContaining([360, 390, 420]));
  });
  it("shrinking work from its end gives free time, not sleep", () => {
    const s = dragBand(base(), "work", "end", -60);
    expect([s.playStart, s.sleepStart]).toEqual([990, 1350]);
    expect(free(s)).toEqual([0, 360]);
  });
  it("a band stretches only into free time, never over the other band", () => {
    expect(dragBand(base(), "sleep", "end", 60)).toEqual(base()); // work starts at wake-up
    const s = dragBand(base(), "sleep", "end", -120);
    expect(dragBand(s, "sleep", "end", 60).sleepEnd).toBe(300);
    expect(dragBand(s, "sleep", "end", 500).sleepEnd).toBe(360);
    expect(dragBand(s, "work", "start", -500).workStart).toBe(240);
    expect(dragBand(base(), "sleep", "start", -60).sleepStart).toBe(1290);
  });
  it("moves sleep whole within the free time around it, at the same length", () => {
    const s = dragBand(base(), "sleep", "move", -60);
    expect([s.sleepStart, s.sleepEnd, s.workStart]).toEqual([1290, 300, 360]);
    expect(sleepLen(s)).toBe(sleepLen(base()));
    expect(dragBand(base(), "sleep", "move", 60)).toEqual(base());
  });
  it("moves work whole within the free time around it, at the same length", () => {
    const s = dragBand(base(), "work", "move", 60);
    expect([s.sleepEnd, s.workStart, s.playStart, s.sleepStart]).toEqual([360, 420, 1110, 1350]);
    expect(workLen(s)).toBe(workLen(base()));
    expect(dragBand(base(), "work", "move", -60)).toEqual(base());
  });
  it("always keeps 30 minutes free", () => {
    const s = dragBand(base(), "work", "end", 2000);
    expect(playLen(s)).toBe(30);
    // work's end reaches bedtime; the hour free after waking is on the far side of work, so it stays
    expect(playLen(dragBand(dragBand(base(), "sleep", "end", -60), "work", "end", 2000))).toBe(60);
  });
  it("snaps to quarter hours and always keeps 24 hours", () => {
    expect(dragBand(base(), "sleep", "move", -7)).toEqual(base());
    expect(dragBand(base(), "sleep", "move", -8).sleepStart).toBe(1335);
    for (const part of ["sleep", "work"] as const) for (const grip of ["start", "end", "move"] as const)
      for (let d = -1500; d <= 1500; d += 97) {
        const s = dragBand(dragBand(base(), "sleep", "end", -60), part, grip, d);
        expect(total(s)).toBe(1440);
        expect(sleepLen(s)).toBeGreaterThanOrEqual(180);
        expect(playLen(s)).toBeGreaterThanOrEqual(30);
        expect(span(s.sleepStart, s.sleepEnd) + span(s.sleepEnd, s.workStart) + span(s.workStart, s.playStart) + span(s.playStart, s.sleepStart)).toBe(1440);
        expect(s.playEnd).toBe(s.sleepStart);
      }
  });
  it("Settings keep the free time after waking when lengths or wake-up change", () => {
    const s = dragBand(base(), "sleep", "end", -60); // wake 05:00, work 06:00
    expect(setWake(s, 360).workStart).toBe(420);
    expect(setLength(s, "work", 600).workStart).toBe(360);
    expect(setLength(s, "work", 600).playStart).toBe(960);
    expect(total(setLength(s, "sleep", 600))).toBe(1440);
  });
  it("old saved days have work starting at wake-up", () => {
    expect(sanitize({ settings: { sleepStart: 1350, sleepEnd: 360, playStart: 1050 } }).settings.workStart).toBe(360);
    expect(sanitize({ settings: { sleepStart: 1350, sleepEnd: 300, workStart: 360, playStart: 1050 } }).settings.workStart).toBe(360);
    expect(sanitize({ settings: { sleepStart: 1350, sleepEnd: 300, workStart: 1200, playStart: 1050 } }).settings.workStart).toBe(300);
  });
});

describe("breaks cut into the sleep and work bands", () => {
  // defaults: sleep 22:30–06:00, work 06:00–17:30
  const ok = (s: ReturnType<typeof base>) => {
    expect(total(s)).toBe(1440);
    for (const part of ["sleep", "work"] as const) {
      const [a, b] = part === "sleep" ? [s.sleepStart, s.sleepEnd] : [s.workStart, s.playStart];
      let last = 0;
      for (const g of s.breaks[part]) {
        const x = span(a, g.from), y = x + span(g.from, g.to);
        expect(x - last).toBeGreaterThanOrEqual(15); // a piece of band before it
        expect(y - x).toBeGreaterThanOrEqual(15);
        last = y;
      }
      if (s.breaks[part].length) expect(span(a, b) - last).toBeGreaterThanOrEqual(15);
    }
    expect(netLen(s, "sleep")).toBeGreaterThanOrEqual(180);
  };
  it("a cut opens an hour where you tap, and work keeps the rest", () => {
    const s = cutBand(base(), "work", 720);
    expect(s.breaks.work).toEqual([{ from: 690, to: 750 }]);
    expect(netLen(s, "work")).toBe(workLen(base()) - 60);
    expect([s.sleepEnd, s.workStart, s.playStart]).toEqual([360, 360, 1050]);
    ok(s);
  });
  it("a cut near an end stays inside the band, with a piece of band left", () => {
    expect(cutBand(base(), "work", 1040).breaks.work).toEqual([{ from: 975, to: 1035 }]);
    expect(cutBand(base(), "work", 365).breaks.work).toEqual([{ from: 375, to: 435 }]);
  });
  it("won't cut inside a break, outside the band, or a band too short", () => {
    const s = cutBand(base(), "work", 720);
    expect(cutBand(s, "work", 720)).toEqual(s);
    expect(cutBand(base(), "work", 1200)).toEqual(base());
    const short = dragBand(base(), "work", "end", -(workLen(base()) - 30));
    expect(cutBand(short, "work", short.workStart + 15)).toEqual(short);
  });
  it("free hours in work get beads; work beads don't double them", () => {
    const s = cutBand(base(), "work", 720);
    expect(slotStarts(s)).toEqual(expect.arrayContaining([690, 720]));
    expect(slotStarts(s).length).toBe(playSlots(s).length + 2);
    const all = { ...s, workBeads: true };
    expect(new Set(slotStarts(all)).size).toBe(slotStarts(all).length);
  });
  it("a break's ends drag; its middle moves it; it stops a piece short of the band's ends and of other breaks", () => {
    const s = cutBand(base(), "work", 720);
    expect(dragBreak(s, "work", 0, "end", 60).breaks.work).toEqual([{ from: 690, to: 810 }]);
    expect(dragBreak(s, "work", 0, "start", -30).breaks.work).toEqual([{ from: 660, to: 750 }]);
    expect(dragBreak(s, "work", 0, "end", 2000).breaks.work).toEqual([{ from: 690, to: 1035 }]);
    expect(dragBreak(s, "work", 0, "move", 60).breaks.work).toEqual([{ from: 750, to: 810 }]);
    expect(dragBreak(s, "work", 0, "move", -2000).breaks.work).toEqual([{ from: 375, to: 435 }]);
    const two = cutBand(s, "work", 900);
    expect(two.breaks.work).toEqual([{ from: 690, to: 750 }, { from: 870, to: 930 }]);
    expect(dragBreak(two, "work", 0, "end", 500).breaks.work[0]).toEqual({ from: 690, to: 855 });
    ok(two);
  });
  it("closing a break joins the band again, by drag or by join", () => {
    const s = cutBand(base(), "work", 720);
    expect(dragBreak(s, "work", 0, "end", -60).breaks.work).toEqual([]);
    expect(dragBreak(s, "work", 0, "start", 90).breaks.work).toEqual([]);
    expect(joinBreak(s, "work", 0).breaks.work).toEqual([]);
  });
  it("breaks ride along when their band moves, and with wake-up", () => {
    const s = cutBand(base(), "work", 720);
    expect(dragBand(s, "work", "move", 60).breaks.work).toEqual([{ from: 750, to: 810 }]);
    expect(dragBand(s, "work", "move", 60).sleepEnd).toBe(360);
    expect(setWake(s, 420).breaks.work).toEqual([{ from: 750, to: 810 }]);
    const n = cutBand(base(), "sleep", 120);
    expect(n.breaks.sleep).toEqual([{ from: 90, to: 150 }]);
    expect(dragBand(n, "sleep", "move", -60).breaks.sleep).toEqual([{ from: 30, to: 90 }]);
  });
  it("shrinking a band trims a break near the end, then lets it go", () => {
    const s = cutBand(base(), "work", 720);
    expect(dragBand(s, "work", "end", -330).breaks.work).toEqual([{ from: 690, to: 705 }]);
    expect(dragBand(s, "work", "end", -400).breaks.work).toEqual([]);
  });
  it("sleep keeps at least 3 hours of actual sleep", () => {
    const short = dragBand(base(), "sleep", "end", -(sleepLen(base()) - 240)); // 4 hours
    const s = cutBand(short, "sleep", short.sleepStart + 120);
    expect(netLen(s, "sleep")).toBe(180);
    expect(netLen(dragBreak(s, "sleep", 0, "end", 120), "sleep")).toBe(180);
    ok(s);
  });
  it("stored breaks are cleaned: junk dropped, ones outside the band dropped", () => {
    const d = sanitize({ settings: { breaks: { work: [{ from: 690, to: 750 }, { from: 1200, to: 1260 }, "x", { from: -5, to: 9999 }], sleep: 3 } } });
    expect(d.settings.breaks).toEqual({ sleep: [], work: [{ from: 690, to: 750 }] });
    expect(sanitize({}).settings.breaks).toEqual({ sleep: [], work: [] });
  });
  it("any run of cuts and drags keeps the day whole", () => {
    let s = base(), seed = 7;
    const rnd = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n; };
    for (let i = 0; i < 400; i++) {
      const part = rnd(2) ? "sleep" : "work", g = (["start", "end", "move"] as const)[rnd(3)];
      const op = rnd(4);
      s = op === 0 ? cutBand(s, part, rnd(1440)) : op === 1 ? dragBreak(s, part, rnd(3), g, rnd(600) - 300) : op === 2 ? dragBand(s, part, g, rnd(600) - 300) : setWake(s, rnd(1440));
      ok(s);
    }
  });
});
