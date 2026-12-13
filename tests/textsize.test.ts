import { describe, expect, it } from "vitest";
import { textScale } from "@/ui/textSize";

describe("text size", () => {
  it("is 1 at the iPhone default and off Apple browsers", () => {
    expect(textScale(() => 17)).toBe(1);
    expect(textScale(() => 0)).toBe(1);
  });
  it("follows larger text, up to 130%", () => {
    expect(textScale(() => 19)).toBe(1.12);
    expect(textScale(() => 40)).toBe(1.3);
  });
  it("never shrinks the app", () => expect(textScale(() => 14)).toBe(1));
});
