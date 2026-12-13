/**
 * One small store, kept in localStorage on this device. Every change is
 * saved at once; other open tabs pick it up through the storage event.
 */
import { useSyncExternalStore } from "react";
import { defaults, sanitize, type Data } from "./model";
import { translate } from "./words";
import { bioCreate, bioSecret } from "./bio";
import { addBio, dropBio, unlockWithBio, createVault, isVault, openVault, rekeyPin, sealVault, unlockWithAnswer, unlockWithPin, type DataKey, type Vault } from "./vault";

export const KEY = "calme:v1";
const subs = new Set<() => void>();
const notify = () => subs.forEach((f) => f());

/**
 * The lock. "none": no passcode, data is stored as plain JSON. "locked": data is
 * in the vault and nothing is open in memory. "open": unlocked; changes are
 * sealed into the vault as they happen. "newPin": opened with the recovery
 * answer, and a new passcode must be set before going on.
 */
export type LockState = "none" | "locked" | "open" | "newPin";
let vault: Vault | null = null;
let key: DataKey | null = null;
let lock: LockState = "none";

let data: Data = load();

function load(): Data {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (!raw) return defaults();
    const parsed = JSON.parse(raw);
    if (isVault(parsed)) { vault = parsed; key = null; lock = "locked"; return defaults(); }
    return sanitize(parsed);
  } catch {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) localStorage.setItem(`${KEY}:unreadable`, raw);
    } catch {
      /* storage unavailable */
    }
    return defaults();
  }
}

export let saveError = false;
let sealing: Promise<void> = Promise.resolve();
function save() {
  if (lock === "locked") return; // never overwrite the vault with what is not open
  if (vault && key) {
    // Seal in order; each save writes the newest data.
    const v0 = vault, k = key;
    sealing = sealing.then(async () => {
      try {
        vault = await sealVault(vault ?? v0, k, JSON.stringify(data));
        localStorage.setItem(KEY, JSON.stringify(vault));
        saveError = false;
      } catch {
        saveError = true;
      }
    });
    return;
  }
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    saveError = false;
  } catch {
    saveError = true;
  }
}
/** Wait until every change so far is written. */
export const flushed = () => sealing;

export function getData() {
  return data;
}

export function update(fn: (d: Data) => Data) {
  if (lock === "locked") return;
  data = fn(data);
  save();
  notify();
}

export function replaceAll(next: Data) {
  if (lock === "locked") return;
  data = next;
  save();
  notify();
}

// ---- backups ----
const BACKUP = "calme:backup";
/** The day of the last backup saved off this phone, if any. */
export function lastBackup(): string | null {
  try { return JSON.parse(localStorage.getItem(BACKUP) ?? "null")?.day ?? null; } catch { return null; }
}
export function markBackedUp(day: string) {
  localStorage.setItem(BACKUP, JSON.stringify({ day }));
  notify();
}

/**
 * Everything, as a backup file. With the passcode on, the file is the sealed
 * vault itself, so it can only be opened with the passcode or the answer.
 */
export async function backupText(): Promise<{ text: string; sealed: boolean }> {
  await sealing;
  if (vault) return { text: JSON.stringify(vault), sealed: true };
  return { text: JSON.stringify(data), sealed: false };
}

/** Restore from a backup file. A sealed one replaces everything and opens with its own passcode. */
export function restoreText(text: string): "sealed" | "plain" {
  const parsed = JSON.parse(text);
  if (isVault(parsed)) {
    vault = parsed; key = null; lock = "locked"; data = defaults();
    localStorage.setItem(KEY, JSON.stringify(parsed));
    lockChanged();
    return "sealed";
  }
  if (!parsed || typeof parsed !== "object" || !("settings" in parsed)) throw new Error("not a Calm-e backup");
  const next = sanitize(parsed);
  data = { ...next, settings: { ...next.settings, onboarded: true } };
  save();
  notify();
  return "plain";
}

/** Erase everything on this device, lock included. */
export function eraseAll() {
  vault = null; key = null; lock = "none";
  data = defaults();
  try { localStorage.removeItem(KEY); localStorage.removeItem("calme:timer"); localStorage.removeItem(TRIES); localStorage.removeItem(BACKUP); } catch { /* */ }
  notify();
}

// ---- the lock ----
const TRIES = "calme:tries";
let lockRev = 0;
const lockSnap = () => lockRev;
const lockChanged = () => { lockRev++; notify(); };
export const lockState = () => lock;
export const lockQuestion = () => vault?.question ?? "";
export const hasBio = () => !!vault?.bio;
export const isLocked = () => lock === "locked" || lock === "newPin";
export function useLock() {
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, lockSnap, lockSnap);
  return { state: lock, question: lockQuestion(), bio: hasBio() };
}

/** After 5 wrong tries, wait 30 s, then 1, 5 and 15 minutes. */
export function waitLeft(now = Date.now()): number {
  try { const t = JSON.parse(localStorage.getItem(TRIES) ?? "{}"); return Math.max(0, (t.until ?? 0) - now); } catch { return 0; }
}
function wrongTry() {
  let t = { n: 0, until: 0 };
  try { t = { ...t, ...JSON.parse(localStorage.getItem(TRIES) ?? "{}") }; } catch { /* */ }
  t.n++;
  const waits = [30, 60, 300, 900];
  if (t.n >= 5) t.until = Date.now() + waits[Math.min(t.n - 5, waits.length - 1)] * 1000;
  localStorage.setItem(TRIES, JSON.stringify(t));
}
const rightTry = () => localStorage.removeItem(TRIES);

async function openWith(k: DataKey | null): Promise<boolean> {
  if (!k || !vault) { wrongTry(); return false; }
  rightTry();
  key = k;
  data = sanitize(JSON.parse(await openVault(vault, k)));
  return true;
}

export async function unlockPin(pin: string): Promise<boolean> {
  if (!vault || waitLeft() > 0) return false;
  if (!(await openWith(await unlockWithPin(vault, pin)))) return false;
  lock = "open"; lockChanged();
  return true;
}

/** Face ID: the first gate. A cancelled prompt is not a wrong try. */
export async function unlockBio(): Promise<boolean> {
  if (!vault?.bio) return false;
  const secret = await bioSecret(vault.bio.id, vault.bio.salt);
  if (!secret) return false;
  const k = await unlockWithBio(vault, secret);
  if (!k) return false;
  key = k; rightTry();
  data = sanitize(JSON.parse(await openVault(vault, k)));
  lock = "open"; lockChanged();
  return true;
}

/** Turn Face ID on (the passcode must already be on). Throws "unsupported" or "cancelled". */
export async function enableBio() {
  if (!vault || !key) throw new Error("no passcode");
  const made = await bioCreate();
  await sealing;
  vault = await addBio(vault, key, made.id, made.salt, made.secret);
  localStorage.setItem(KEY, JSON.stringify(vault));
  lockChanged();
}

export async function disableBio() {
  if (!vault || !key) return;
  await sealing;
  vault = dropBio(vault);
  localStorage.setItem(KEY, JSON.stringify(vault));
  lockChanged();
}

/** Forgot the passcode: the answer opens the journal, then a new passcode is set. */
export async function unlockAnswer(answer: string): Promise<boolean> {
  if (!vault || waitLeft() > 0) return false;
  if (!(await openWith(await unlockWithAnswer(vault, answer)))) return false;
  lock = "newPin"; lockChanged();
  return true;
}

export async function setNewPin(pin: string) {
  if (!vault || !key) return;
  vault = await rekeyPin(vault, key, pin);
  lock = "open";
  save();
  await sealing;
  lockChanged();
}

/** Turn the lock on: from now on everything is kept sealed. */
export async function enableLock(pin: string, question: string, answer: string) {
  const made = await createVault(pin, question, answer, JSON.stringify(data));
  vault = made.vault; key = made.key; lock = "open";
  localStorage.setItem(KEY, JSON.stringify(vault));
  lockChanged();
}

/** Turn the lock off (asks for the passcode first): data is stored plain again. */
export async function disableLock(pin: string): Promise<boolean> {
  if (!vault || !(await unlockWithPin(vault, pin))) return false;
  await sealing;
  vault = null; key = null; lock = "none";
  save();
  lockChanged();
  return true;
}

/** Lock now: nothing stays open in memory. */
export async function lockNow() {
  if (!vault || lock !== "open") return;
  await sealing;
  key = null; lock = "locked"; data = defaults();
  lockChanged();
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    if (vault && key) {
      try {
        const v = JSON.parse(e.newValue ?? "null");
        if (isVault(v)) { vault = v; openVault(v, key).then((j) => { data = sanitize(JSON.parse(j)); notify(); }).catch(() => {}); }
      } catch { /* */ }
      return;
    }
    data = load();
    lockChanged();
  });
}

export function useData(): Data {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => data,
    () => data,
  );
}

/** The app's words in the chosen language. */
export function useT() {
  const d = useData();
  return translate(d.settings.lang, d.words);
}
