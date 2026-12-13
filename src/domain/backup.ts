/**
 * Saving a backup off the phone. Calm-e keeps everything on this device, in
 * the browser's storage for this site. A web app can't write files on its own,
 * so a backup is one tap: the share sheet opens, and you choose where it goes
 * (Files, iCloud Drive, AirDrop to your new phone, or email to yourself).
 */
import { backupText, markBackedUp, restoreText } from "./store";

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Returns "shared", "downloaded" or "cancelled". */
export async function saveBackup(): Promise<"shared" | "downloaded" | "cancelled"> {
  const { text } = await backupText();
  const name = `calm-e-backup-${dayKey()}.json`;
  const file = new File([text], name, { type: "application/json" });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: "Calm-e backup" });
      markBackedUp(dayKey());
      return "shared";
    } catch (e) {
      if ((e as Error)?.name === "AbortError") return "cancelled";
      // sharing failed for another reason: fall back to a download
    }
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  markBackedUp(dayKey());
  return "downloaded";
}

export async function restoreFile(f: File): Promise<"sealed" | "plain"> {
  return restoreText(await f.text());
}
