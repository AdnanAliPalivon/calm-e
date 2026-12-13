/**
 * One small store, kept in localStorage on this device. Every change is
 * saved at once; other open tabs pick it up through the storage event.
 */
import { useSyncExternalStore } from "react";
import { defaults, sanitize, type Data } from "./model";
import { translate } from "./words";

export const KEY = "calme:v1";
let data: Data = load();
const subs = new Set<() => void>();

function load(): Data {
  try {
    const raw = typeof localStorage !== "undefined" ? localStorage.getItem(KEY) : null;
    if (!raw) return defaults();
    return sanitize(JSON.parse(raw));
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
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
    saveError = false;
  } catch {
    saveError = true;
  }
}

export function getData() {
  return data;
}

export function update(fn: (d: Data) => Data) {
  data = fn(data);
  save();
  subs.forEach((f) => f());
}

export function replaceAll(next: Data) {
  data = next;
  save();
  subs.forEach((f) => f());
}

if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key !== KEY) return;
    data = load();
    subs.forEach((f) => f());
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
