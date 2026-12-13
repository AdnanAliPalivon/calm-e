import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { daySky, sunUp } from "@/engines/sky";
import { parsePlaces, searchPlaces } from "@/engines/places";

// Expected values were produced by Polivon's engine (the same maths) for 13 Dec 2026.
const CITIES = [
  ["Seattle", 47.6062, -122.3321, "America/Los_Angeles", 469, 977, 433, 1013, 356, 1090],
  ["Denver", 39.7392, -104.9903, "America/Denver", 432, 995, 402, 1026, 335, 1092],
  ["Boston", 42.3601, -71.0589, "America/New_York", 424, 971, 393, 1003, 323, 1073],
  ["Anchorage", 61.2181, -149.9003, "America/Anchorage", 607, 940, 545, 1002, 432, 1115],
] as const;

describe("daySky", () => {
  for (const [name, lat, lon, tz, sr, ss, cd, ck, ad, ak] of CITIES) {
    it(`matches Polivon's engine for ${name}`, () => {
      const s = daySky("2026-12-13", { lat, lon, tz });
      expect([s.sunrise, s.sunset, s.civilDawn, s.civilDusk, s.astroDawn, s.astroDusk]).toEqual([sr, ss, cd, ck, ad, ak]);
    });
  }

  it("reports polar night instead of inventing a sunrise", () => {
    const s = daySky("2026-12-13", { lat: 71.2906, lon: -156.7887, tz: "America/Anchorage" });
    expect(s.sunrise).toBeNull();
    expect(s.sunset).toBeNull();
    expect(s.polar).toBe("night");
    expect(sunUp(s, 720)).toBe(false);
  });

  it("knows when the sun is up", () => {
    const s = daySky("2026-12-13", { lat: 47.6062, lon: -122.3321, tz: "America/Los_Angeles" });
    expect(sunUp(s, 620)).toBe(true);
    expect(sunUp(s, 1000)).toBe(false);
  });
});

describe("places", () => {
  const places = parsePlaces(readFileSync("public/cities.tsv", "utf8"));
  it("finds US cities with their time zone", () => {
    const [p] = searchPlaces(places, "Seattle");
    expect(p.countryCode).toBe("US");
    expect(p.tz).toBe("America/Los_Angeles");
    expect(Math.abs(p.lat - 47.6)).toBeLessThan(0.1);
  });
  it("narrows by state", () => {
    const hits = searchPlaces(places, "Portland, Maine");
    expect(hits[0].region).toBe("Maine");
  });
});

import { moonLine } from "@/engines/sky";
describe("moon line", () => {
  const skopje = { lat: 41.9981, lon: 21.4254, tz: "Europe/Skopje" };
  it("says when the moon set and rises, and its real phase (Skopje, 22:23 on 13 Dec 2026)", () => {
    const t = moonLine(new Date("2026-12-13T21:23:00Z"), skopje);
    expect(t).toMatch(/^Moon set 20:01 · rises \d\d:\d\d · waxing crescent, 20% lit$/);
  });
  it("while it is up, says when it sets (Skopje, 18:00)", () => {
    expect(moonLine(new Date("2026-12-13T17:00:00Z"), skopje)).toBe("Moon up · sets 20:01 · waxing crescent, 18% lit");
  });
});

import { skyTip } from "@/engines/sky";
describe("dial bubbles", () => {
  const sk = { lat: 41.9981, lon: 21.4254, tz: "Europe/Skopje" };
  it("the moon: its phase, how lit, the next full moon", () =>
    expect(skyTip("moon", new Date("2026-12-13T17:00:00Z"), sk)).toEqual({ title: "Waxing crescent", line: "18% lit · full moon 24 Dec" }));
  it("the star: why there's no moon, and when it rises", () =>
    expect(skyTip("star", new Date("2026-12-13T21:23:00Z"), sk)).toEqual({ title: "No moon up", line: "Below the horizon · rises 10:29" }));
  it("the sun: how high, when it sets", () =>
    expect(skyTip("sun", new Date("2026-12-13T11:00:00Z"), sk).line).toMatch(/^\d+° up · sets 16:03$/));
  it("sunrise and sunset: what they are and the exact time", () => {
    expect(skyTip("sunrise", new Date("2026-12-13T11:00:00Z"), sk)).toEqual({ title: "Sunrise 06:53", line: "The sun clears the horizon" });
    expect(skyTip("sunset", new Date("2026-12-13T11:00:00Z"), sk)).toEqual({ title: "Sunset 16:03", line: "The sun drops below the horizon" });
  });
});
