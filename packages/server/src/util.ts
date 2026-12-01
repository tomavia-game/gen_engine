import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

/** URL-safe random id. 16 chars of base32 is 80 bits: unguessable, short in links. */
export function newId(len = 16): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789";
  const bytes = randomBytes(len);
  let out = "";
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export const ID_RE = /^[a-z0-9]{8,32}$/;

export function newEditToken(): string {
  return randomBytes(24).toString("base64url");
}

/** Tokens are high-entropy, so a plain sha256 is enough; no slow hash needed. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function tokenMatches(token: unknown, hash: string | undefined): boolean {
  if (typeof token !== "string" || !hash || token.length > 200) return false;
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(hash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** UTC day key, e.g. "2026-12-01". */
export function dayKey(now = Date.now()): string {
  return new Date(now).toISOString().slice(0, 10);
}

/** Seconds until the counter for today can be forgotten (end of day plus slack). */
export const COUNTER_TTL_SECONDS = 2 * 86_400;

export function shortHash(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex").slice(0, 10);
}

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
