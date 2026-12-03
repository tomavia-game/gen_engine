/** Building, validating and loading the library manifest. */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { AnimName, Asset, AssetKind, AssetManifest } from "@gen/spec";
import { STYLE_BIBLE } from "./style";

export const MANIFEST_VERSION = 1;

const KINDS: AssetKind[] = ["character", "enemy", "boss", "prop", "item", "weapon", "projectile", "effect", "texture", "cap", "backdrop", "portrait", "titlecard", "ui", "vehicle", "creature"];
const ANIMS: AnimName[] = ["idle", "walk", "jump", "attack", "hurt", "tell", "dead", "cast", "open", "closed", "on", "off", "dir", "top", "wreck"];

export function buildManifest(assets: Asset[], generatedAt = new Date().toISOString()): AssetManifest {
  const sorted = [...assets].sort((a, b) => (a.kind === b.kind ? a.id.localeCompare(b.id) : KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind)));
  return { version: MANIFEST_VERSION, style: STYLE_BIBLE, generatedAt, assets: sorted };
}

export interface ValidationIssue {
  id: string;
  problem: string;
}

/**
 * Structural validation against the `Asset` contract plus library rules:
 * unique ids, 8 to 15 lowercase tags, frames inside the image, an idle frame,
 * and (when `root` is given) the file exists.
 */
export function validateManifest(m: AssetManifest, root?: string): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const seen = new Set<string>();
  if (typeof m.version !== "number") issues.push({ id: "-", problem: "version missing" });
  if (!Array.isArray(m.assets)) return [{ id: "-", problem: "assets is not an array" }];
  for (const a of m.assets) {
    const bad = (problem: string) => issues.push({ id: a.id ?? "?", problem });
    if (!a.id || !/^[a-z0-9_]+$/.test(a.id)) bad("id must be lowercase snake case");
    if (seen.has(a.id)) bad("duplicate id");
    seen.add(a.id);
    if (!KINDS.includes(a.kind)) bad(`unknown kind ${a.kind}`);
    if (!a.name) bad("name missing");
    if (!a.desc) bad("desc missing");
    if (!Array.isArray(a.tags) || a.tags.length < 8 || a.tags.length > 15) bad(`needs 8-15 tags, has ${a.tags?.length}`);
    else if (a.tags.some((t) => t !== t.toLowerCase() || !t.trim())) bad("tags must be lowercase");
    if (!Array.isArray(a.biomes)) bad("biomes not an array");
    if (!Array.isArray(a.roles)) bad("roles not an array");
    if (!a.file || a.file.startsWith("/")) bad("file must be library-relative");
    if (!(a.w > 0 && a.h > 0)) bad("bad size");
    if (!(a.tiles > 0)) bad("tiles must be positive");
    if (!["right", "front", "none"].includes(a.facing)) bad("bad facing");
    if (!(a.hue >= 0 && a.hue < 360) || !(a.hueShare >= 0 && a.hueShare <= 1)) bad("bad hue");
    if (!Array.isArray(a.colors) || a.colors.some((c) => !/^#[0-9a-f]{6}$/.test(c))) bad("bad colors");
    if (a.tile && a.tile !== "xy" && a.tile !== "x") bad("bad tile");
    if (!a.source?.model) bad("source missing");
    if (!a.frames?.idle?.length) bad("no idle frame");
    for (const [anim, list] of Object.entries(a.frames ?? {})) {
      if (!ANIMS.includes(anim as AnimName)) bad(`unknown animation ${anim}`);
      for (const f of list ?? []) {
        if (f.x < 0 || f.y < 0 || f.x + f.w > a.w || f.y + f.h > a.h) bad(`frame ${anim} outside image`);
        if (f.px < 0 || f.px > f.w || f.py < 0 || f.py > f.h) bad(`pivot ${anim} outside frame`);
      }
    }
    if (a.dirs !== undefined && (a.frames.dir?.length !== a.dirs || !a.frames.top?.length)) bad(`dirs ${a.dirs} needs that many dir frames and a top frame`);
    if (root && a.file && !existsSync(join(root, a.file))) bad(`file missing: ${a.file}`);
  }
  return issues;
}

export function loadManifest(path: string): AssetManifest {
  const m = JSON.parse(readFileSync(path, "utf8")) as AssetManifest;
  const issues = validateManifest(m);
  if (issues.length) throw new Error(`invalid manifest ${path}: ${issues.slice(0, 5).map((i) => `${i.id}: ${i.problem}`).join("; ")}${issues.length > 5 ? ` (+${issues.length - 5} more)` : ""}`);
  return m;
}
