import { describe, expect, it } from "vitest";
import { defaults, greeting, sanitize } from "@/domain/model";
import { translate, WORDS } from "@/domain/words";

describe("greetings and words", () => {
  it("greets by the time of day, or in your own words", () => {
    const t = translate("en", {});
    expect(greeting(8, "Sam", "", t)).toBe("Good morning, Sam");
    expect(greeting(20, "", "", t)).toBe("Good evening");
    expect(greeting(8, "Sam", "Welcome back", t)).toBe("Welcome back, Sam");
  });
  it("Wakhi uses your words and falls back to English for the rest", () => {
    const t = translate("wbl", { morning: "Test-morning" });
    expect(greeting(8, "Sam", "", t)).toBe("Test-morning, Sam");
    expect(t("start")).toBe(WORDS.start);
    expect(translate("en", { morning: "Test-morning" })("morning")).toBe("Good morning");
  });
  it("sanitize keeps language, greeting and only known words", () => {
    const d = sanitize({ ...defaults(), settings: { ...defaults().settings, lang: "wbl", greet: "  Hi there " }, words: { morning: "x", nope: "y", start: 5 } });
    expect(d.settings.lang).toBe("wbl");
    expect(d.settings.greet).toBe("Hi there");
    expect(d.words).toEqual({ morning: "x" });
    expect(sanitize({}).settings.lang).toBe("en");
  });
});

import { heard } from "@/features/dictation";
const res = (...p: [string, boolean][]) => p.map(([t, f]) => Object.assign([{ transcript: t }], { isFinal: f }));
describe("what dictation heard", () => {
  it("joins separate results", () => {
    expect(heard(res(["I climbed", true], [" the ridge", false]))).toBe("I climbed the ridge");
  });
  it("does not double words when Safari repeats them in a growing result", () => {
    expect(heard(res(["I climbed", true], ["I climbed the ridge", false]))).toBe("I climbed the ridge");
    expect(heard(res(["hello", true], ["hello", true], ["hello there", false]))).toBe("hello there");
  });
});
