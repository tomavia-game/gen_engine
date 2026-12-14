/**
 * The session header of play telemetry: who is playing what, without saying who.
 *
 * A session is one mount of one game in the player: a Restart is an event inside it (the
 * recorder's "restart" signal), and turning telemetry back on in the pause menu starts a
 * new one. The id is random, made here, held in memory only (never in localStorage, a
 * cookie or the URL), so two plays by the same person cannot be joined.
 */
import { TELEMETRY_LIMITS, type CameraMode, type GameSpec, type TelemetryBatch, type TelemetryKind } from "@gen/spec";
import type { SessionHeader } from "@gen/telemetry/record/types";
import type { InputKind } from "../contracts";

type RandomSource = Pick<Crypto, "getRandomValues"> | null | undefined;

const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** 16 random bytes as unpadded base64url: 22 characters. `Math.random` only when the browser has no crypto. */
export function newSessionId(rng: RandomSource = (globalThis as { crypto?: Crypto }).crypto): string {
  const bytes = new Uint8Array(16);
  if (rng && typeof rng.getRandomValues === "function") rng.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const n = (bytes[i]! << 16) | ((bytes[i + 1] ?? 0) << 8) | (bytes[i + 2] ?? 0);
    const left = bytes.length - i;
    out += B64URL[(n >> 18) & 63]! + B64URL[(n >> 12) & 63]!;
    if (left > 1) out += B64URL[(n >> 6) & 63]!;
    if (left > 2) out += B64URL[n & 63]!;
  }
  return out;
}

export type DeviceClass = TelemetryBatch["dev"];

/**
 * Phone, tablet or desktop from the pointer and the screen's smaller side (CSS pixels).
 * A coarse pointer under 600 px is a phone, a coarse pointer above it a tablet, anything
 * with a fine pointer a desktop. No user agent string is read or sent.
 */
export function classifyDevice(coarse: boolean, shortSide: number): DeviceClass {
  if (!coarse) return "desktop";
  return shortSide > 0 && shortSide < 600 ? "phone" : "tablet";
}

export function deviceClass(): DeviceClass {
  try {
    const w = globalThis as { matchMedia?: (q: string) => { matches: boolean }; screen?: { width: number; height: number } };
    const coarse = !!w.matchMedia?.("(pointer: coarse)").matches;
    const s = w.screen;
    return classifyDevice(coarse, s ? Math.min(s.width, s.height) : 0);
  } catch {
    return "desktop";
  }
}

/**
 * How play data is grouped: side or top for regional games; for an open world, survival when
 * its family is survival, or the open-world core with blocks to gather (the same split the
 * engine's tutorial makes, `packages/sim/src/open/tutorial/lessons.ts`), else city.
 */
export function telemetryKind(spec: GameSpec): TelemetryKind {
  const open = spec.open;
  if (!open) return spec.meta.view === "side" ? "side" : "top";
  const fam = open.family ?? "core";
  return fam === "survival" || (fam === "core" && !!spec.blocks?.length) ? "open_survival" : "open_city";
}

/** The published version as a number; "draft", absent or unreadable is 0. */
export function gameVersion(version: string | undefined): number {
  if (!version || !/^\d{1,6}$/.test(version)) return 0;
  return Math.min(100_000, Number(version));
}

const GAME_ID = /^[a-z0-9]{8,32}$/;
const BUILD = /^[A-Za-z0-9._-]{1,24}$/;

export interface HeaderInput {
  spec: GameSpec;
  gameId?: string;
  version?: string;
  build?: string;
  session: string;
  dev: DeviceClass;
  inp: InputKind;
  r: "2d" | "3d";
  cam?: CameraMode;
  /** The browser is driven by automation; default: what `navigator.webdriver` says. */
  automated?: boolean;
}

/** True when the browser says a script is driving it (WebDriver, Playwright, Puppeteer). */
export function automatedBrowser(nav: { webdriver?: boolean } | undefined = (globalThis as { navigator?: { webdriver?: boolean } }).navigator): boolean {
  return nav?.webdriver === true;
}

/**
 * The header the recorder puts on every batch, or null when the game id is not one the
 * route would accept (a preview, a local test): such a session sends nothing at all.
 * The camera is only named in a 3D open world, where there is a choice.
 */
export function sessionHeader(h: HeaderInput): SessionHeader | null {
  if (!h.gameId || !GAME_ID.test(h.gameId)) return null;
  // An unpublished draft is never recorded: the route would drop it, so nothing is sent at all.
  if (gameVersion(h.version) < 1) return null;
  const header: SessionHeader = {
    s: h.session,
    g: h.gameId,
    gv: gameVersion(h.version),
    dev: h.dev,
    inp: h.inp,
    kind: telemetryKind(h.spec),
    diff: h.spec.meta.difficulty ?? "standard",
    r: h.r,
  };
  if (h.spec.open && h.r === "3d" && h.cam) header.cam = h.cam;
  if (h.build && BUILD.test(h.build)) header.build = h.build;
  // Scripted play (a test harness, the study's playthroughs) says so, and is counted apart from people.
  if (h.automated ?? automatedBrowser()) header.auto = true;
  return header;
}

/** Flush interval in milliseconds. */
export const FLUSH_MS = TELEMETRY_LIMITS.flushSeconds * 1000;
