/**
 * What each pacing beat puts into a top-view space (a room, a chamber or a
 * clearing). Several beats sharing a space spread across it.
 */
import { Tile, type BeatRef } from "@gen/spec";
import { placeHosts, type HostSet } from "../hosts";
import { landmarkTop } from "./decor";
import type { Rect, TopKit } from "./kit";
import { wantsPen } from "./pen";
import { centre } from "./rooms";

const RESHAPES = new Set(["maze", "hazards", "teach"]);
const ORDER = ["maze", "hazards", "teach"];

/** Beats that rewrite the floor go first, so they never bury what other beats placed. */
export function terrainFirst<T extends { beat: BeatRef }>(list: T[]): T[] {
  const first = list.filter((m) => RESHAPES.has(m.beat.beat)).sort((a, z) => ORDER.indexOf(a.beat.beat) - ORDER.indexOf(z.beat.beat));
  return [...first, ...list.filter((m) => !RESHAPES.has(m.beat.beat))];
}

export function roomBeat(kit: TopKit, r: Rect, beat: BeatRef, index: number, hosts: HostSet, k: number, n: number, room: string | undefined, first: boolean): void {
  const b = kit.b;
  const c = kit.content;
  const ctr = centre(r);
  // Slot centre for this beat within the space.
  const sx = n > 1 ? Math.floor(r.x + ((k + 0.5) * r.w) / n) : ctr.x;
  const sy = ctr.y;
  const spot = (dx = 0, dy = 0) => kit.freeNear(sx + dx, sy + dy);
  switch (beat.beat) {
    case "intro": {
      const hint = c.hint("move") ?? c.hint("attack");
      if (hint) { const p = spot(-2, -1); kit.object("sign", p.x, p.y, { text: hint }); }
      break;
    }
    case "rest": {
      const p = spot();
      kit.checkpoint(p.x, p.y);
      break;
    }
    case "treasure": case "choice": {
      if (beat.beat === "choice") {
        // Two rewards on pedestals; taking one is the choice.
        const a = spot(-3, 0), z = spot(3, 0);
        kit.chest(a.x, a.y, c.treasureItem({ beat: "treasure", ref: "" }));
        kit.chest(z.x, z.y, c.treasureItem({ beat: "treasure", ref: "" }));
        b.anchor(`choice:${index}`, ctr.x + 0.5, ctr.y + 0.5);
      } else {
        const p = spot(0, -1);
        kit.chest(p.x, p.y, c.treasureItem(beat));
        if (c.difficulty >= 4 && !first) kit.enemies(c.count(1), r, { room });
      }
      break;
    }
    case "secret": {
      const it = c.secretItem();
      const p = spot();
      if (it) b.spawn("pickup", it, p.x + 0.5, p.y + 0.5);
      else kit.object("breakable", p.x, p.y);
      b.anchor(`secret:${index}`, p.x + 0.5, p.y + 0.5);
      break;
    }
    case "combat_room": case "gauntlet": case "ambush":
      kit.enemies(Math.max(2, c.count(beat.beat === "ambush" ? 4 : 3.5)), r, { room, dormant: beat.beat === "ambush" });
      break;
    case "miniboss": {
      const e = c.toughest();
      if (e) { const s = kit.placeEnemy(e, r, [], { room }); if (s) b.anchor("miniboss", s.x, s.y); }
      break;
    }
    case "boss": {
      const p = kit.freeNear(ctr.x, r.y + Math.floor(r.h / 3));
      const bossId = kit.plan.region.boss;
      if (bossId) b.spawn("boss", bossId, p.x + 0.5, p.y + 0.5, room ? { room } : {});
      else { const e = c.toughest(); if (e) b.spawn("enemy", e.id, p.x + 0.5, p.y + 0.5, room ? { room } : {}); }
      b.anchor("boss", p.x + 0.5, p.y + 0.5);
      break;
    }
    case "waves": {
      const w = kit.plan.region.waves ?? { count: 3, seconds: 30 };
      b.anchor("waves", ctr.x + 0.5, ctr.y + 0.5);
      const pts = [[r.x + 1, r.y + 1], [r.x + r.w - 2, r.y + 1], [r.x + 1, r.y + r.h - 2], [r.x + r.w - 2, r.y + r.h - 2]];
      pts.forEach(([x, y], i) => { const p = kit.freeNear(x!, y!); b.anchor(`wave_spawn:${i}`, p.x + 0.5, p.y + 0.5); });
      for (let i = 1; i <= Math.min(12, w.count); i++) {
        const list = kit.enemies(Math.min(8, 1 + c.count(2) + Math.floor(i / 2)), r, { room, dormant: true });
        for (const s of list) s.uid = `w${i}_${s.uid}`;
      }
      break;
    }
    case "hazards": {
      // Spike rows with gaps, plus a flame jet or two.
      for (let y = r.y + 2; y < r.y + r.h - 2; y += 3)
        for (let x = r.x + 1; x < r.x + r.w - 1; x++) if ((x + y) % 5 !== 0 && kit.isFloor(x, y) && !kit.keep.has(y * kit.w + x) && Math.abs(x - ctr.x) > 1) b.set(x, y, Tile.Hazard);
      const p = spot(2, 2);
      kit.object("flame_jet", p.x, p.y, { period: 2.4, dir: 0 });
      break;
    }
    case "puzzle":
      if (wantsPen(kit)) { kit.pens.push({ x: sx, y: sy, index }); break; }
      // The switch or plate is placed with the gate (see the layout); add a hint sign.
      { const p = spot(0, 2); kit.object("sign", p.x, p.y, { text: c.hint("puzzle") ?? "The way on answers to something in this room." }); }
      break;
    case "maze":
      maze(kit, r, index);
      break;
    case "teach": {
      const hint = c.hint(beat.ref);
      if (hint) { const p = spot(-1, -1); kit.object("sign", p.x, p.y, { text: hint }); }
      if (beat.ref === "dash" && kit.plan.abilities.includes("dash")) {
        // A short pit line to roll across, with a way round.
        for (let x = r.x + 2; x < r.x + r.w - 2; x++) if (Math.abs(x - ctr.x) > 1 && kit.isFloor(x, ctr.y + 2)) b.set(x, ctr.y + 2, Tile.Pit);
      }
      break;
    }
    default:
      break;
  }
  if (hosts.landmarks.length || hosts.npcs.length || hosts.objects.length) {
    const p = spot(0, n > 1 ? 0 : -1);
    const used: { x: number; y: number }[] = [p];
    placeHosts(b, kit.spec, hosts, { x: p.x + 0.5, y: p.y + 0.5 }, (i) => {
      const q = kit.freeNear(p.x + (i % 2 ? -3 : 3) * Math.ceil(i / 2), p.y + 1, used);
      used.push(q);
      return { x: q.x + 0.5, y: q.y + 0.5 };
    }, (id, x, y) => landmarkTop(kit, id, x, y));
    if (hosts.npcs.length) kit.safe.push({ x: p.x + 0.5, y: p.y + 0.5, r: 5 });
  }
}

/** A small maze in the room's interior with a reward in a dead end. */
function maze(kit: TopKit, r: Rect, index: number) {
  const b = kit.b;
  const rng = kit.rng.fork("maze", index);
  const x0 = r.x + 1, y0 = r.y + 1;
  const cw = Math.floor((r.w - 2) / 2), ch = Math.floor((r.h - 2) / 2);
  if (cw < 2 || ch < 2) return;
  // Walls everywhere inside, then carve a perfect maze on odd cells.
  // Never wall over anything already placed in the room.
  const taken = new Set(b.spawns.map((s) => Math.floor(s.y) * kit.w + Math.floor(s.x)));
  for (let y = y0; y < y0 + ch * 2 + 1; y++) for (let x = x0; x < x0 + cw * 2 + 1; x++) if (!kit.keep.has(y * kit.w + x) && !taken.has(y * kit.w + x) && b.get(x, y) === Tile.Empty) b.set(x, y, Tile.Low);
  const seen = new Set<number>();
  const stack = [[0, 0]];
  seen.add(0);
  const cellAt = (i: number, j: number) => [x0 + 1 + i * 2 - 1, y0 + 1 + j * 2 - 1] as const;
  let deepest = [0, 0], depth = 0;
  while (stack.length) {
    const [i, j] = stack[stack.length - 1]!;
    const [cx, cy] = cellAt(i!, j!);
    kit.carve(cx + 1, cy + 1);
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => { const ni = i! + dx!, nj = j! + dy!; return ni >= 0 && nj >= 0 && ni < cw && nj < ch && !seen.has(nj * cw + ni); });
    if (!opts.length) { if (stack.length > depth) { depth = stack.length; deepest = [i!, j!]; } stack.pop(); continue; }
    const [dx, dy] = rng.pick(opts);
    const ni = i! + dx!, nj = j! + dy!;
    kit.carve(cx + 1 + dx!, cy + 1 + dy!);
    seen.add(nj * cw + ni);
    stack.push([ni, nj]);
  }
  // Keep the centre cross open so the room still connects its doors.
  const ctr = centre(r);
  for (let x = r.x; x < r.x + r.w; x++) for (const y of [ctr.y, ctr.y - 1]) if (b.get(x, y) === Tile.Low) kit.carve(x, y);
  for (let y = r.y; y < r.y + r.h; y++) for (const x of [ctr.x, ctr.x - 1]) if (b.get(x, y) === Tile.Low) kit.carve(x, y);
  const [di, dj] = deepest;
  const [dx, dy] = cellAt(di!, dj!);
  const it = kit.content.secretItem() ?? kit.content.treasureItem({ beat: "treasure", ref: "" });
  if (it) kit.b.spawn("pickup", it, dx + 1.5, dy + 1.5);
}
