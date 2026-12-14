/**
 * Data access for server components and the share-image route. Goes to the
 * remote API when API_ORIGIN is set, otherwise calls the handler in process
 * (no HTTP hop to ourselves, which would not work during build anyway).
 */
import { cache } from "react";
import type { GameRecord } from "@gen/spec";
import { handleApi } from "./apiHandler";

const origin = () => (process.env.API_ORIGIN ?? "").replace(/\/+$/, "");

async function call(path: string): Promise<Response> {
  const o = origin();
  if (o) return fetch(`${o}${path}`, { cache: "no-store", headers: { accept: "application/json" } });
  return handleApi(new Request(`http://in-process${path}`, { headers: { accept: "application/json" } }));
}

export const getGameRecord = cache(async (id: string): Promise<GameRecord | null> => {
  try {
    const res = await call(`/api/games/${encodeURIComponent(id)}`);
    if (!res.ok) return null;
    const body = (await res.json()) as { game?: GameRecord };
    return body.game ?? null;
  } catch {
    return null;
  }
});

/** One page of the gallery, newest first. `before` (a `next` from the page above) gives the older page. */
export async function listPublished(limit = 24, before?: number): Promise<{ games: GameRecord[]; next?: number; error?: string }> {
  try {
    const res = await call(`/api/games?limit=${limit}${before ? `&before=${before}` : ""}`);
    if (!res.ok) return { games: [], error: `status ${res.status}` };
    const body = (await res.json()) as { games?: GameRecord[]; next?: number };
    return { games: body.games ?? [], ...(typeof body.next === "number" ? { next: body.next } : {}) };
  } catch (err) {
    return { games: [], error: String(err) };
  }
}

/**
 * Resolve an asset URL as the server sees it: absolute URLs are fetched,
 * `/api/...` paths go through the API (mock CDN, local storage), and other
 * relative paths are joined to the CDN base.
 */
export async function fetchAsset(url: string): Promise<{ bytes: ArrayBuffer; type: string } | null> {
  try {
    let res: Response;
    if (/^https?:\/\//.test(url)) res = await fetch(url);
    else if (url.startsWith("/api/")) res = await call(url);
    else {
      const cdn = (process.env.NEXT_PUBLIC_CDN_BASE ?? "").replace(/\/+$/, "");
      if (!cdn) return null;
      res = await fetch(`${cdn}/${url.replace(/^\/+/, "")}`);
    }
    if (!res.ok) return null;
    return { bytes: await res.arrayBuffer(), type: res.headers.get("content-type") ?? "image/png" };
  } catch {
    return null;
  }
}
