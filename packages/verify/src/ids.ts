/**
 * Duplicate ids. The first entry keeps its id (it is what lookups already
 * resolve to); later duplicates get a numeric suffix. References are updated
 * where the duplicate can be told apart: landmark references carry their
 * region, so those that sit in the renamed landmark's region follow it.
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "./context";
import { refSites } from "./refs";

interface Table {
  path: string;
  rows: { id: string }[];
}

function tables(spec: GameSpec): Table[] {
  const t: Table[] = [
    { path: "weapons", rows: spec.weapons }, { path: "enemies", rows: spec.enemies },
    { path: "bosses", rows: spec.bosses }, { path: "npcs", rows: spec.npcs }, { path: "items", rows: spec.items },
    { path: "upgrades", rows: spec.upgrades }, { path: "objects", rows: spec.objects },
    { path: "regions", rows: spec.regions }, { path: "quests", rows: spec.quests },
    { path: "dialogues", rows: spec.dialogues }, { path: "rules", rows: spec.rules },
    { path: "behaviors", rows: spec.behaviors }, { path: "brief.checklist", rows: spec.brief.checklist },
  ];
  // Open-world tables (absent in every other game).
  for (const key of ["vehicles", "factions", "peds", "blocks", "recipes"] as const) {
    const rows = spec[key];
    if (rows) t.push({ path: key, rows });
  }
  spec.dialogues.forEach((d, i) => t.push({ path: `dialogues[${i}].nodes`, rows: d.nodes }));
  spec.behaviors.forEach((b, i) => t.push({ path: `behaviors[${i}].states`, rows: b.states }));
  return t;
}

const freshId = (base: string, taken: Set<string>): string => {
  for (let n = 2; ; n++) {
    const suffix = `_${n}`;
    const id = base.slice(0, 48 - suffix.length) + suffix;
    if (!taken.has(id)) return id;
  }
};

export function fixDuplicateIds(ctx: Ctx): void {
  const spec = ctx.spec;
  let changed = false;
  for (const t of tables(spec)) {
    const taken = new Set(t.rows.map((r) => r.id));
    const seen = new Set<string>();
    t.rows.forEach((row, i) => {
      if (!seen.has(row.id)) { seen.add(row.id); return; }
      const id = freshId(row.id, taken);
      taken.add(id);
      ctx.fixed("id.duplicate", `${t.path}[${i}].id`, `Id "${row.id}" is used twice in ${t.path}; the later entry was renamed to "${id}".`,
        `References to "${row.id}" still mean the first entry; point any meant for the second at "${id}".`);
      row.id = id;
      changed = true;
    });
  }

  // Landmarks are unique across all regions because objectives and actions name them without a region.
  const allLandmarks = new Set(spec.regions.flatMap((r) => r.landmarks.map((l) => l.id)));
  const seen = new Set<string>();
  spec.regions.forEach((r, ri) => r.landmarks.forEach((l, li) => {
    if (!seen.has(l.id)) { seen.add(l.id); return; }
    const old = l.id;
    const id = freshId(old, allLandmarks);
    allLandmarks.add(id);
    l.id = id;
    changed = true;
    let moved = 0;
    for (const s of refSites(spec)) {
      if (s.kind === "landmark" && s.region === r.id && s.value === old) { s.set(id); moved++; }
    }
    ctx.fixed("id.duplicate", `regions[${ri}].landmarks[${li}].id`,
      `Landmark id "${old}" is already used in another region; renamed to "${id}" and updated ${moved} reference(s) in ${r.id}.`,
      `Give landmarks ids unique across the whole game.`);
  }));
  if (changed) ctx.invalidate();
}
