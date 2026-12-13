/**
 * Face ID through a passkey that stays on this phone (WebAuthn). The passkey's
 * PRF extension returns secret bytes only after Face ID succeeds, and those
 * bytes unlock the journal key. No server is involved: nothing is sent anywhere.
 * Needs iOS 18 or later (or a recent Android or Mac browser).
 */
import { b64url, fromB64 } from "./vault";

type PrfResults = { prf?: { enabled?: boolean; results?: { first?: ArrayBuffer } } };

export async function bioAvailable(): Promise<boolean> {
  try {
    return typeof PublicKeyCredential !== "undefined" && (await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch {
    return false;
  }
}

const rand = (n: number) => crypto.getRandomValues(new Uint8Array(n));

async function evalPrf(id: string, salt: Uint8Array): Promise<Uint8Array | null> {
  const cred = (await navigator.credentials.get({
    publicKey: {
      challenge: rand(32), userVerification: "required", timeout: 60000,
      allowCredentials: [{ type: "public-key", id: fromB64(id) as BufferSource }],
      extensions: { prf: { eval: { first: salt as BufferSource } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  const first = (cred?.getClientExtensionResults() as PrfResults | undefined)?.prf?.results?.first;
  return first ? new Uint8Array(first) : null;
}

/** Make the passkey and read its secret. Throws "unsupported" when this phone can't give one. */
export async function bioCreate(): Promise<{ id: string; salt: string; secret: Uint8Array }> {
  const salt = rand(32);
  const cred = (await navigator.credentials.create({
    publicKey: {
      challenge: rand(32),
      rp: { name: "Calm-e" },
      user: { id: rand(16) as BufferSource, name: "Calm-e journal", displayName: "Calm-e journal" },
      pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: "platform", residentKey: "required", userVerification: "required" },
      timeout: 60000,
      extensions: { prf: { eval: { first: salt as BufferSource } } } as AuthenticationExtensionsClientInputs,
    },
  })) as PublicKeyCredential | null;
  if (!cred) throw new Error("cancelled");
  const id = b64url(new Uint8Array(cred.rawId));
  const ext = cred.getClientExtensionResults() as PrfResults;
  if (ext.prf?.enabled === false) throw new Error("unsupported");
  // Some phones give the secret at creation; others only when the passkey is used.
  const secret = ext.prf?.results?.first ? new Uint8Array(ext.prf.results.first) : await evalPrf(id, salt);
  if (!secret) throw new Error("unsupported");
  return { id, salt: b64url(salt), secret };
}

/** Ask for Face ID and return the secret, or null if it was cancelled or failed. */
export async function bioSecret(id: string, salt: string): Promise<Uint8Array | null> {
  try {
    return await evalPrf(id, fromB64(salt));
  } catch {
    return null;
  }
}
