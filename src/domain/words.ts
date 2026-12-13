/**
 * The words Calm-e shows on its main screens, in English. Wakhi words are the
 * user's own, typed in Settings; any word left blank shows in English.
 */
export const WORDS = {
  morning: "Good morning",
  afternoon: "Good afternoon",
  evening: "Good evening",
  night: "Good night",
  today: "Today",
  peaks: "Peaks",
  debrief: "Debrief",
  settings: "Settings",
  history: "Play history",
  start: "Start",
  pause: "Pause",
  resume: "Resume",
  sessions: "Sessions",
  done: "Done",
  missed: "Missed",
  todo: "To-do",
  sleep: "Sleep",
  work: "Work",
  play: "Play",
  wake: "Wake up",
  howAreYou: "How are you, really?",
  mood: "Mood",
  energy: "Energy",
  writePage: "Write a page",
  save: "Save",
  pages: "Recent pages",
  takeBreak: "Take a break",
} as const;
export type WordKey = keyof typeof WORDS;
export type Lang = "en" | "wbl";
export const LANGS: { id: Lang; name: string; native: string }[] = [
  { id: "en", name: "English", native: "English" },
  { id: "wbl", name: "Wakhi", native: "Wakhi · x̌ik zik" },
];

export function translate(lang: Lang, words: Partial<Record<WordKey, string>>) {
  return (k: WordKey): string => (lang === "wbl" && words[k]?.trim()) || WORDS[k];
}
