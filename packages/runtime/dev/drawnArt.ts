import type { ArtSpec } from "@gen/spec";

export function drawnArt(q: URLSearchParams): { art?: ArtSpec } {
  const family = q.get("family");
  if (!family) return {};
  const art: Record<string, unknown> = { family };
  for (const k of ["ground", "dark", "light", "accent", "second"]) if (q.get(k)) art[k] = `#${q.get(k)}`;
  return { art: art as ArtSpec };
}
