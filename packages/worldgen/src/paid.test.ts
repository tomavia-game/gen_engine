import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { GEN_CLEAR_WALKS, GEN_PAID_MOVES, Tile, parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld, checkWorld, copiesOf, paidMoves, paymentFaults, planWorld } from "./index";
import { abilitiesAt } from "./plan";

const root = path.join(__dirname, "../../..");
const load = (file: string): GameSpec => parseSpec((JSON.parse(readFileSync(path.join(root, file), "utf8")) as { spec: unknown }).spec);
const atVersion = (spec: GameSpec, gen: number): GameSpec => ({ ...spec, meta: { ...spec.meta, gen } });
const hash = (spec: GameSpec) => createHash("sha1").update(JSON.stringify(buildWorld(spec, spec.meta.seed))).digest("hex");

const GIFTS = ["quick_laces", "spring_sneakers", "sail_jacket", "tower_key"];
const PAID_AT = { dash: "bakery_mailbox", double_jump: "fruit_stall_mailbox", glide: "washline_mailbox" };

function oneSourcePerGift(): GameSpec {
  const spec = load("docs/study/2026-12-23/bundles/rooftop-post.json");
  for (const o of spec.objects) if (GIFTS.includes(o.item)) o.item = "";
  for (const r of spec.regions) {
    r.beats = r.beats.filter((b) => !(b.beat === "treasure" && GIFTS.includes(b.ref)));
    for (const [move, at] of Object.entries(PAID_AT)) {
      const teach = r.beats.findIndex((b) => b.beat === "teach" && b.ref === move);
      const payer = r.beats.findIndex((b) => b.ref === at);
      if (teach >= 0 && payer > teach) r.beats.splice(payer, 0, ...r.beats.splice(teach, 1));
    }
  }
  return spec;
}

const post = oneSourcePerGift();

describe("moves paid by a delivery (#307)", () => {
  it("are known to the regions behind the gate that needs them, and after the payer in its own region", () => {
    expect(paidMoves(post).map((p) => [p.ability, p.payer, p.region])).toEqual([
      ["dash", "mailbox_bakery", "harbor_roofs"], ["double_jump", "mailbox_fruit", "market_awnings"], ["glide", "mailbox_washline", "laundry_lanes"],
    ]);
    const plan = planWorld(post);
    expect(plan.ordered.map((r) => r.abilities)).toEqual([
      ["wall_jump"], ["dash", "wall_jump"], ["dash", "double_jump", "wall_jump"], ["dash", "double_jump", "glide", "wall_jump"], ["dash", "double_jump", "glide", "wall_jump"],
    ]);
    for (const [k, move] of Object.keys(PAID_AT).entries()) {
      const region = plan.ordered[k]!;
      const payer = region.region.beats.findIndex((b) => b.ref === Object.values(PAID_AT)[k]);
      expect(abilitiesAt(post, region, payer), move).not.toContain(move);
      expect(abilitiesAt(post, region, payer + 1), move).toContain(move);
    }
    expect(planWorld(atVersion(post, GEN_PAID_MOVES - 1)).ordered.map((r) => r.abilities)).toEqual(Array(5).fill(["wall_jump"]));
  });

  it("no way to a payer needs its payment, on eight seeds", () => {
    for (const seed of [9153, 1, 2, 3, 4, 5, 6, 7]) {
      const world = buildWorld(post, seed);
      expect(paymentFaults(post, world), String(seed)).toEqual([]);
      expect(checkWorld(post, world).issues, String(seed)).toEqual([]);
    }
  }, 60_000);

  it("a door on the way to the payer that needs its payment is found, though the world check passes", () => {
    const spec = structuredClone(post);
    const lanes = spec.regions.find((r) => r.id === "laundry_lanes")!;
    spec.objects.push({ ...structuredClone(spec.objects.find((o) => o.id === "door_market")!), id: "door_lanes", region: "laundry_lanes", gate: { kind: "ability", ref: "glide", n: 1 } });
    lanes.beats.splice(lanes.beats.findIndex((b) => b.ref === "washline_mailbox"), 0, { beat: "key_door", ref: "door_lanes" });
    const world = buildWorld(spec);
    expect(checkWorld(spec, world).issues).toEqual([]);
    expect(paymentFaults(spec, world).map((f) => [f.payment.ability, f.missing])).toEqual([["glide", ["mailbox_washline"]]]);
  });

  it("a payment whose goods lie behind ground shaped for it is left out of the plan", () => {
    const spec = structuredClone(post);
    spec.player.items = spec.player.items.filter((i) => i.item !== "letter");
    const roofs = spec.regions.find((r) => r.id === "harbor_roofs")!;
    roofs.beats.splice(roofs.beats.findIndex((b) => b.beat === "exit"), 0, { beat: "treasure", ref: "letter" });
    expect(planWorld(spec).payments.map((p) => p.ability)).toContain("dash");
    const world = buildWorld(spec);
    expect(copiesOf(spec, world, "letter").some((c) => c.area === "harbor_roofs")).toBe(true);
    expect(paymentFaults(spec, world).filter((f) => f.payment.ability === "dash")).toEqual([]);
  });

  it("a region the player can enter without the move is not planned with it", () => {
    const spec = structuredClone(post);
    spec.regions[1]!.connections[0]!.gate = undefined;
    expect(planWorld(spec).ordered[2]!.abilities).not.toContain("double_jump");
  });
});

describe("the walkway before a double jump (#307, Laundry Lanes on seed 3)", () => {
  const split = (gen: number) => {
    const area = buildWorld(atVersion(post, gen), 3).areas.laundry_lanes!;
    const at = (x: number, y: number) => area.tiles[y * area.w + x];
    const inner = Array.from({ length: area.w - 4 }, (_, k) => k + 2);
    return Array.from({ length: area.h - 3 }, (_, k) => k + 2)
      .filter((y) => inner.every((x) => at(x, y) === Tile.OneWay) && inner.some((x) => at(x, y - 1) === Tile.Solid || at(x, y - 2) === Tile.Solid)).length;
  };
  it("has no rock hanging into head height from version 3", () => {
    expect(split(GEN_CLEAR_WALKS)).toBe(0);
  });

  it("stored side-view worlds keep theirs", () => {
    const boat = load("packages/pipeline/smoke-results/regional-check/a_paper_boat_saves_the_books_of_a_library_that_i.json");
    expect(boat.meta.gen).toBeUndefined();
    expect(hash(boat)).toBe("f96748b76089073015b42896a38d7ab3e46e9e97");
  });
});

describe("a written chest over a slab the player cannot climb (#307)", () => {
  it("does not take the place of the generated one", () => {
    const boat = atVersion(load("packages/pipeline/smoke-results/regional-check/a_paper_boat_saves_the_books_of_a_library_that_i.json"), 3);
    expect(copiesOf(boat, buildWorld(boat), "wing_crease").map((c) => c.written)).toEqual([false]);
  });
});
