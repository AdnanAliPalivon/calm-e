/**
 * The journal vault: everything Calm-e keeps, encrypted on this device.
 *
 * A random data key encrypts the data (AES-GCM, 256-bit). That key is stored
 * twice, each copy wrapped by a key derived (PBKDF2-SHA-256) from one secret:
 * the 4-digit passcode, and the answer to the recovery question. Either secret
 * opens the vault; neither is stored. Only the question is kept in the clear.
 *
 * A 4-digit passcode has 10,000 possibilities. The slow key derivation makes
 * each guess cost real time, but someone holding a copy of the device's data
 * and a fast computer could still try them all. The passcode keeps the journal
 * private from someone picking up the phone; it is not a bank vault.
 */

const ITER = 600_000;
const subtle = () => globalThis.crypto.subtle;
const te = new TextEncoder(), td = new TextDecoder();

const b64 = (b: ArrayBuffer | Uint8Array) => {
  const u = b instanceof Uint8Array ? b : new Uint8Array(b);
  let s = "";
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000));
  return btoa(s);
};
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const rand = (n: number) => globalThis.crypto.getRandomValues(new Uint8Array(n));

interface Wrap { salt: string; iv: string; key: string }
export interface Vault {
  calmeVault: 1;
  iter: number;
  question: string;
  pin: Wrap;
  answer: Wrap;
  data: { iv: string; ct: string };
}

/** Answers are matched forgiving case, spacing and punctuation. */
export const normAnswer = (s: string) => s.toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

export const isVault = (x: unknown): x is Vault => !!x && typeof x === "object" && (x as Vault).calmeVault === 1 && typeof (x as Vault).data?.ct === "string";

async function kek(secret: string, salt: Uint8Array, iter: number) {
  const base = await subtle().importKey("raw", te.encode(secret), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}

async function wrap(raw: Uint8Array, secret: string, iter: number): Promise<Wrap> {
  const salt = rand(16), iv = rand(12);
  const k = await kek(secret, salt, iter);
  const ct = await subtle().encrypt({ name: "AES-GCM", iv: iv as BufferSource }, k, raw as BufferSource);
  return { salt: b64(salt), iv: b64(iv), key: b64(ct) };
}

async function unwrap(w: Wrap, secret: string, iter: number): Promise<Uint8Array | null> {
  try {
    const k = await kek(secret, unb64(w.salt), iter);
    return new Uint8Array(await subtle().decrypt({ name: "AES-GCM", iv: unb64(w.iv) as BufferSource }, k, unb64(w.key) as BufferSource));
  } catch {
    return null; // wrong secret: the authenticated decryption fails
  }
}

/** The open data key, held only in memory while the app is unlocked. */
export type DataKey = Uint8Array;

const aes = (raw: DataKey, use: KeyUsage) => subtle().importKey("raw", raw as BufferSource, "AES-GCM", false, [use]);

export async function sealVault(v: Omit<Vault, "data"> & { data?: Vault["data"] }, key: DataKey, json: string): Promise<Vault> {
  const iv = rand(12);
  const ct = await subtle().encrypt({ name: "AES-GCM", iv: iv as BufferSource }, await aes(key, "encrypt"), te.encode(json));
  return { ...v, data: { iv: b64(iv), ct: b64(ct) } } as Vault;
}

export async function openVault(v: Vault, key: DataKey): Promise<string> {
  const pt = await subtle().decrypt({ name: "AES-GCM", iv: unb64(v.data.iv) as BufferSource }, await aes(key, "decrypt"), unb64(v.data.ct) as BufferSource);
  return td.decode(pt);
}

export async function createVault(pin: string, question: string, answer: string, json: string, iter = ITER): Promise<{ vault: Vault; key: DataKey }> {
  const key = rand(32);
  const [p, a] = await Promise.all([wrap(key, pin, iter), wrap(key, normAnswer(answer), iter)]);
  const vault = await sealVault({ calmeVault: 1, iter, question: question.trim(), pin: p, answer: a }, key, json);
  return { vault, key };
}

export const unlockWithPin = (v: Vault, pin: string) => unwrap(v.pin, pin, v.iter);
export const unlockWithAnswer = (v: Vault, answer: string) => unwrap(v.answer, normAnswer(answer), v.iter);

export async function rekeyPin(v: Vault, key: DataKey, pin: string): Promise<Vault> {
  return { ...v, pin: await wrap(key, pin, v.iter) };
}
