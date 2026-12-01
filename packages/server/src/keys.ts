/**
 * Object keys. Everything a published game points at is immutable: per-game
 * assets and drafts are content-addressed, published bundles are versioned.
 * The CDN caches all of them for a year; only lib/manifest.json is short-lived.
 */
import { shortHash } from "./util";

const EXT: Record<string, string> = {
  "image/png": "png",
  "image/webp": "webp",
  "image/jpeg": "jpg",
  "image/gif": "gif",
  "application/json": "json",
  "audio/mpeg": "mp3",
  "audio/ogg": "ogg",
};

export function assetKey(gameId: string, name: string, bytes: Uint8Array, contentType: string): string {
  let safe = name.replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^[._]+/, "").slice(0, 80) || "asset";
  const ext = EXT[contentType.split(";")[0].trim().toLowerCase()];
  if (ext && !/\.[A-Za-z0-9]{2,5}$/.test(safe)) safe += `.${ext}`;
  return `games/${gameId}/a/${shortHash(bytes)}-${safe}`;
}

export function draftKeys(gameId: string, bundleBytes: Uint8Array): { bundle: string; assets: string } {
  const h = shortHash(bundleBytes);
  return { bundle: `games/${gameId}/draft/${h}/bundle.json`, assets: `games/${gameId}/draft/${h}/assets.json` };
}

export function versionKeys(gameId: string, version: number): { bundle: string; assets: string } {
  return { bundle: `games/${gameId}/v${version}/bundle.json`, assets: `games/${gameId}/v${version}/assets.json` };
}

const MIME_BY_EXT: Record<string, string> = {
  png: "image/png",
  webp: "image/webp",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  svg: "image/svg+xml",
  json: "application/json",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
  txt: "text/plain; charset=utf-8",
  md: "text/plain; charset=utf-8",
};

export function mimeForKey(key: string): string {
  const ext = key.slice(key.lastIndexOf(".") + 1).toLowerCase();
  return MIME_BY_EXT[ext] ?? "application/octet-stream";
}
