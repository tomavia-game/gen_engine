/**
 * Where play begins on the open area. The home's door is where the player stands to use
 * the home, so starting on it put the player in front of the building they "just came
 * out of", facing it: walking toward the first giver often led straight back inside, and
 * in the wilds the giver and the home's lamp stood on the same tile. The start is a few
 * steps out from the door instead: a walkable tile (open on at least three sides)
 * that the door reaches in STEP_MIN..STEP_MAX steps without a gate, clear of the door's
 * trigger, of every spawn (NPCs, objects, vehicles) and of decor, preferring the side of
 * the first mission's giver and ground that is not a road. Integer arithmetic only.
 */
import { Tile } from "@gen/spec";
import { S, type OpenGen } from "./gen";

/** Steps from the home door to the start (walking distance on tiles). */
const STEP_MIN = 3;
const STEP_MAX = 5;
/** How far a search looks from the door (Chebyshev tiles). */
const WINDOW = STEP_MAX + 2;
/** Clearance in squared tiles from an NPC, object or prop, and from a vehicle (a bigger footprint). */
const CLEAR2 = 2.25;
const CLEAR2_VEHICLE = 6.25;

/** Where the first mission is taken: its giver's spawn, else its place's anchor, else null. */
export function firstGiverPoint(g: OpenGen): { x: number; y: number } | null {
  const spec = g.spec;
  const missions = spec.quests.filter((q) => q.mission && !(q.mission.requires ?? []).length);
  const rank = (k: string) => (k === "story" ? 0 : k === "side" ? 1 : 2);
  missions.sort((a, b) => rank(a.mission!.kind) - rank(b.mission!.kind));
  const first = missions[0]?.mission;
  if (!first) return null;
  if (first.giver) {
    const sp = g.b.spawns.find((s) => s.kind === "npc" && s.ref === first.giver);
    if (sp) return { x: sp.x, y: sp.y };
    const npc = spec.npcs.find((n) => n.id === first.giver);
    // A giver inside a building: its door.
    const site = npc?.at ? g.sites.find((x) => x.id === npc.at) : undefined;
    if (site) return { x: site.door.x, y: site.door.y };
  }
  if (first.at) {
    const a = g.b.anchors[first.at];
    if (a) return { x: a.x, y: a.y };
  }
  return null;
}

/**
 * Move the "start" anchor off the home door. `giver` is where the first mission is taken
 * (null when there is none). Leaves the anchor alone when no tile qualifies.
 */
export function placeStart(g: OpenGen, giver: { x: number; y: number } | null): void {
  const { N, b } = g;
  const home = g.sites.find((s) => s.id === g.spec.open?.home);
  const st = b.anchors.start;
  const from = home ? home.door : st;
  if (!from) return;
  const fx = Math.floor(from.x), fy = Math.floor(from.y);
  const side = 2 * WINDOW + 1;
  const ix = (x: number, y: number) => (y - fy + WINDOW) * side + (x - fx + WINDOW);
  const walk = (x: number, y: number) => g.inner(x, y) && g.tile[y * N + x] === Tile.Empty && !g.gate[y * N + x];
  // Breadth-first steps from the door, gates closed, inside the window.
  const steps = new Int16Array(side * side).fill(-1);
  if (!walk(fx, fy)) return;
  steps[ix(fx, fy)] = 0;
  const q: number[] = [fx, fy];
  for (let k = 0; k < q.length; k += 2) {
    const x = q[k]!, y = q[k + 1]!;
    const s = steps[ix(x, y)]!;
    if (s >= STEP_MAX) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const nx = x + dx, ny = y + dy;
      if (Math.abs(nx - fx) > WINDOW || Math.abs(ny - fy) > WINDOW || steps[ix(nx, ny)]! >= 0 || !walk(nx, ny)) continue;
      steps[ix(nx, ny)] = s + 1;
      q.push(nx, ny);
    }
  }
  // Things to keep clear of, near the door only.
  const R = WINDOW + 3;
  const things: { x: number; y: number; r2: number }[] = [];
  const nearDoor = (x: number, y: number) => Math.abs(x - from.x) <= R && Math.abs(y - from.y) <= R;
  for (const sp of b.spawns) if (nearDoor(sp.x, sp.y)) things.push({ x: sp.x, y: sp.y, r2: sp.kind === "vehicle" ? CLEAR2_VEHICLE : CLEAR2 });
  // Props that stand (lamps, signs, rocks); swaying ground cover is walked through.
  for (const d of b.decor) if (!d.sway && nearDoor(d.x, d.y)) things.push({ x: d.x, y: d.y, r2: CLEAR2 });
  const ent = home?.entrance;
  let best: { x: number; y: number; road: number; score: number } | null = null;
  for (let y = fy - WINDOW; y <= fy + WINDOW; y++)
    for (let x = fx - WINDOW; x <= fx + WINDOW; x++) {
      const s = steps[ix(x, y)]!;
      if (s < STEP_MIN || s > STEP_MAX) continue;
      const i = y * N + x;
      if (g.block[i] || g.surf[i] === S.Bridge || g.surf[i] === S.Water) continue;
      // Room to move: at most one side against a wall (a sidewalk along a building is fine).
      if ((walk(x + 1, y) ? 1 : 0) + (walk(x - 1, y) ? 1 : 0) + (walk(x, y + 1) ? 1 : 0) + (walk(x, y - 1) ? 1 : 0) < 3) continue;
      // Clear of the door's trigger (the entrance cell) by more than the door itself is.
      if (ent && Math.max(Math.abs(x - ent.x), Math.abs(y - ent.y)) < STEP_MIN) continue;
      const cx = x + 0.5, cy = y + 0.5;
      if (things.some((t) => (t.x - cx) * (t.x - cx) + (t.y - cy) * (t.y - cy) < t.r2)) continue;
      const road = g.surf[i] === S.Road ? 1 : 0;
      // Toward the giver when there is one; otherwise straight out from the building.
      const tx = giver ? giver.x : from.x + (ent ? (from.x - (ent.x + 0.5)) * STEP_MIN : 0);
      const ty = giver ? giver.y : from.y + (ent ? (from.y - (ent.y + 0.5)) * STEP_MIN : STEP_MIN);
      const score = (tx - cx) * (tx - cx) + (ty - cy) * (ty - cy);
      if (!best || road < best.road || (road === best.road && score < best.score)) best = { x: cx, y: cy, road, score };
    }
  if (best) b.anchor("start", best.x, best.y);
}
