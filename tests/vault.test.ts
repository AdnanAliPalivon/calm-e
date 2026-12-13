import { describe, expect, it } from "vitest";
import { createVault, isVault, normAnswer, openVault, rekeyPin, sealVault, unlockWithAnswer, unlockWithPin } from "@/domain/vault";

const json = JSON.stringify({ entries: [{ title: "Synthetic test page", text: "Synthetic words only." }] });

describe("the journal vault", () => {
  it("keeps nothing readable: the text is not in what is stored", async () => {
    const { vault } = await createVault("4826", "First school?", "Hill Road School", json);
    const stored = JSON.stringify(vault);
    expect(isVault(vault)).toBe(true);
    expect(stored).not.toContain("Synthetic");
    expect(stored).not.toContain("4826");
    expect(stored).not.toContain("hill road");
    expect(vault.question).toBe("First school?");
  });
  it("opens with the passcode and only the passcode", async () => {
    const { vault } = await createVault("4826", "First school?", "Hill Road School", json);
    expect(await unlockWithPin(vault, "1111")).toBeNull();
    const key = await unlockWithPin(vault, "4826");
    expect(key).not.toBeNull();
    expect(await openVault(vault, key!)).toBe(json);
  });
  it("opens with the answer too, forgiving case, spaces and punctuation", async () => {
    const { vault } = await createVault("4826", "First school?", "Hill Road School", json);
    expect(await unlockWithAnswer(vault, "valley school")).toBeNull();
    const key = await unlockWithAnswer(vault, "  hill road school. ");
    expect(await openVault(vault, key!)).toBe(json);
    expect(normAnswer(" Hill  ROAD, school!")).toBe("hill road school");
  });
  it("a new passcode replaces the old; the answer still works", async () => {
    const { vault, key } = await createVault("4826", "First school?", "Hill Road School", json);
    const v2 = await rekeyPin(vault, key, "9931");
    expect(await unlockWithPin(v2, "4826")).toBeNull();
    expect(await unlockWithPin(v2, "9931")).not.toBeNull();
    expect(await unlockWithAnswer(v2, "hill road school")).not.toBeNull();
  });
  it("saving again changes the sealed data and keeps it readable", async () => {
    const { vault, key } = await createVault("4826", "Q?", "a", json);
    const next = JSON.stringify({ entries: [] });
    const v2 = await sealVault(vault, key, next);
    expect(v2.data.ct).not.toBe(vault.data.ct);
    expect(await openVault(v2, (await unlockWithPin(v2, "4826"))!)).toBe(next);
  });
  it("is not fooled by plain data", () => {
    expect(isVault({ settings: {} })).toBe(false);
    expect(isVault(null)).toBe(false);
  });
});

import { addBio, unlockWithBio } from "@/domain/vault";
describe("Face ID", () => {
  it("a key from the phone's Face ID opens the vault; other bytes don't", async () => {
    const { vault, key } = await createVault("4826", "First school?", "Hill Road School", json, 1000);
    const secret = new Uint8Array(32).fill(7);
    const v2 = await addBio(vault, key, "cred-1", "c2FsdA==", secret);
    expect(v2.bio?.id).toBe("cred-1");
    expect(await unlockWithBio(v2, new Uint8Array(32).fill(8))).toBeNull();
    const k = await unlockWithBio(v2, secret);
    expect(await openVault(v2, k!)).toBe(json);
    expect(await unlockWithPin(v2, "4826")).not.toBeNull();
  });
});
