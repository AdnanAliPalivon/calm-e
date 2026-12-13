import { describe, expect, it } from "vitest";
import { beadsOn, defaults, moveBoundary, playLen, playSlots, sanitize, setBead, sleepLen, slotStarts, windowSlots, workLen, workedDays, workSlots, type Data } from "@/domain/model";
import { moonName, moonNow } from "@/engines/sky";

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
