import { describe, expect, it } from "vitest";
import { beadsOn, defaults, setLength, setWake, workOnPeak, moveBoundary, playLen, playSlots, sanitize, setBead, sleepLen, slotStarts, windowSlots, workLen, workedDays, workSlots, type Data } from "@/domain/model";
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
