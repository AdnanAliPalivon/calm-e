import { describe, expect, it } from "vitest";
import { isTabSwipe } from "@/ui/swipe";

describe("tab swipe", () => {
  it("takes a quick sideways swipe", () => expect(isTabSwipe(-120, 10, 250)).toBe(true));
  it("ignores a short nudge", () => expect(isTabSwipe(40, 0, 100)).toBe(false));
  it("ignores scrolling down the page", () => expect(isTabSwipe(80, 90, 300)).toBe(false));
  it("ignores a slow drag", () => expect(isTabSwipe(150, 5, 1500)).toBe(false));
});
