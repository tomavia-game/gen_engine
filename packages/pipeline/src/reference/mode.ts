import type { ReferencePack } from "@gen/spec";

export type ReferenceMode = "off" | "art" | "all";

export function referenceMode(env: Record<string, string | undefined>): ReferenceMode {
  const v = (env.PIPELINE_REFERENCES ?? "").trim().toLowerCase();
  if (v === "0" || v === "off") return "off";
  if (v === "all") return "all";
  return "art";
}

export function packForMode(pack: ReferencePack | null, mode: ReferenceMode): ReferencePack | null {
  if (!pack || mode === "off") return null;
  if (mode === "all") return pack;
  const { open: _open, ...rest } = pack;
  return { ...rest, enemies: [], bosses: [], regions: [] };
}
