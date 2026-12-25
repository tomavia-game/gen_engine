import { describe, expect, it } from "vitest";
import { Stuff, Tile, sideEnvelope, type Area, type GameSpec, type View } from "@gen/spec";
import { bareSpec } from "../../../../sim/src/test-utils";
import { sideReach } from "../../check/side";
import { topReach } from "../../check/top";
import { jumper } from "../../physics";
import { Rng } from "../../rng";
import { POUR_SITES, makeStamp, siteAlone } from ".";

const KITS: string[][] = [[], ["double_jump"], ["dash"], ["double_jump", "dash", "glide"]];

function reaches(spec: GameSpec, area: Area, tiles: number[], abilities: string[], scale: number): boolean {
  const from = area.anchors.start!;
  const goal = area.sites![0]!.goal;
  const at = { ...area, tiles };
  const st = { abilities: new Set(abilities), closed: new Set<string>() };
  if (area.view === "top") return topReach(at, st, from)[Math.floor(goal.y) * area.w + Math.floor(goal.x)] === 1;
  const r = sideReach(at, jumper(spec.player, abilities, scale), st, from);
  const y = Math.round(goal.y);
  for (let x = Math.floor(goal.x) - 1; x <= goal.x + 1; x++) if (r.stand.has(y * area.w + x)) return true;
  return false;
}

const unsolved = (area: Area): number[] => {
  const t = area.tiles.slice();
  for (const [i, tile] of area.sites![0]!.cells!) t[i] = tile;
  return t;
};

const PITS = new Set(["slab_rope", "freeze_pool"]);

function floats(area: Area, tiles: number[]): boolean {
  const side = area.view === "side";
  const open = (i: number) => tiles[i] !== Tile.Solid && tiles[i] !== Tile.Breakable && (side || (tiles[i] !== Tile.Low && tiles[i] !== Tile.Water && tiles[i] !== Tile.Pit));
  const fits = (i: number) => open(i) && (!side || (i >= area.w && open(i - area.w)));
  const cell = (p: { x: number; y: number }) => Math.floor(side ? p.y - 0.5 : p.y) * area.w + Math.floor(p.x);
  const goal = cell(area.sites![0]!.goal);
  const seen = new Set([cell(area.anchors.start!)]);
  for (const i of seen) for (const j of [i - 1, i + 1, i - area.w, i + area.w]) if (j >= 0 && j < tiles.length && fits(j)) seen.add(j);
  return seen.has(goal);
}

describe("pour sites are shut without the substance and open once solved", () => {
  for (const view of ["side", "top"] as View[])
    for (const k of POUR_SITES.filter((x) => x.views.includes(view)))
      it(`${view} ${k.kind} with ${k.substance}`, () => {
        let made = 0;
        for (let seed = 1; seed <= 24; seed++) {
          const abilities = KITS[seed % KITS.length]!;
          const strength = 1 + (seed % 5);
          const spec = bareSpec(view, (s) => (s.player.abilities = abilities as never));
          const env = sideEnvelope(spec.player, abilities);
          const role = k.roles[seed % k.roles.length]!;
          const stamp = makeStamp(k.kind, view, { rng: new Rng(seed * 31), role, substance: k.substance, strength, gap: Math.ceil(env.maxGap), rise: Math.floor(env.maxClimb) });
          if (!stamp) continue;
          made++;
          const area = Object.values(siteAlone(spec, stamp, role).areas)[0]!;
          expect(reaches(spec, area, unsolved(area), abilities, 1), `seed ${seed} without the power`).toBe(false);
          expect(reaches(spec, area, area.tiles, abilities, 0.8), `seed ${seed} once solved`).toBe(true);
          expect(area.tiles.length).toBe(area.stuff!.length);
          expect(area.stuff!.some((s) => s !== Stuff.None) || area.links!.length > 0).toBe(true);
          if (!PITS.has(k.kind)) expect(floats(area, unsolved(area)), `seed ${seed} for a body that flies`).toBe(false);
          expect(area.tiles[Math.floor(area.sites![0]!.goal.y - (view === "side" ? 1 : 0)) * area.w + Math.floor(area.sites![0]!.goal.x)]).toBe(Tile.Empty);
        }
        expect(made).toBeGreaterThan(5);
      });
});

describe("pour stamps are the same from the same seed", () => {
  it("builds every kind twice", () => {
    for (const k of POUR_SITES) for (const view of k.views) {
      const make = () => makeStamp(k.kind, view, { rng: new Rng(77), role: k.roles[0]!, substance: k.substance, strength: 3, gap: 6, rise: 3 });
      expect(make()).toEqual(make());
    }
  });
});
