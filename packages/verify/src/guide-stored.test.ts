import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { NO_INPUT, SIM_GUIDE_REACH, SIM_PLATE_BLOCK, parseSpec, type BuiltWorld, type GameSpec, type Sim, type Spawn } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { plainTextIssues } from "./text";

const STUDY = new URL("../../../docs/study/", import.meta.url);

interface Stored { spec: GameSpec; world: BuiltWorld; balance: Record<string, number>; states: Record<string, string> }

function stored(bundle: string, states = ""): Stored {
  const b = JSON.parse(readFileSync(new URL(bundle, STUDY), "utf8")) as { spec: unknown; balance: Record<string, number> };
  const spec = parseSpec(b.spec);
  const out: Record<string, string> = {};
  if (states) {
    const dir = mkdtempSync(join(tmpdir(), "guide-states-"));
    execFileSync("tar", ["-xzf", new URL(states, STUDY).pathname, "-C", dir]);
    for (const f of readdirSync(join(dir, "states")).sort()) out[f.replace(".json", "")] = (JSON.parse(readFileSync(join(dir, "states", f), "utf8")) as { sim: string }).sim;
    rmSync(dir, { recursive: true });
  }
  return { spec, world: buildWorld(spec, spec.meta.seed), balance: b.balance, states: out };
}

function simAt(s: Stored, version: number | undefined, state = ""): Sim {
  const spec = { ...s.spec, meta: { ...s.spec.meta, sim: version } };
  const sim = createSim({ spec, world: s.world, seed: spec.meta.seed, balance: s.balance, autostart: true });
  if (state) sim.load(s.states[state]!);
  return sim;
}

const typeOf = (spec: GameSpec, s: Spawn): string => s.objectType ?? spec.objects.find((o) => o.id === s.ref)?.type ?? s.ref;

const idle = (sim: Sim, n: number) => { for (let i = 0; i < n; i++) sim.step(NO_INPUT); };

const MUSEUM = () => stored("2026-12-23/bundles/museum-night.json", "2026-12-23/data/museum-night/states.tar.gz");
const PHARAOH = () => stored("2026-12-23/bundles/pharaoh-tiles.json", "2026-12-23/data/pharaoh-tiles/states.tar.gz");
const DROWNED = () => stored("2026-12-14-b/data/drowned-archive/bundle.json");

function walk(s: Stored, version: number | undefined): { views: number; hash: string } {
  const hash = createHash("sha256");
  let views = 0;
  const note = (sim: Sim) => {
    const st = sim.state;
    hash.update(JSON.stringify([st.areaId, st.guide, st.quests.map((q) => [q.id, q.instruction, q.target])], (_k, v: unknown) => (typeof v === "number" ? Math.round(v * 10) / 10 : v)));
    views++;
  };
  for (const state of Object.keys(s.states)) {
    const sim = simAt(s, version, state);
    for (let i = 0; i < 8; i++) (idle(sim, 31), note(sim));
  }
  for (const area of Object.values(s.world.areas)) {
    const plates = area.spawns.filter((p) => typeOf(s.spec, p) === "pressure_plate");
    const points = [...plates, ...area.spawns.filter((p) => p.kind === "object" || p.kind === "pickup").filter((_, i) => i % 3 === 0)].slice(0, 14);
    for (const q of s.spec.quests) q.stages.forEach((_, stage) => {
      const sim = simAt(s, version);
      idle(sim, 2);
      sim.inject({ godMode: true, quests: { [q.id]: stage } });
      for (const p of points) {
        sim.inject({ area: area.id, pos: { x: p.x, y: p.y } });
        idle(sim, 31);
        note(sim);
      }
    });
  }
  return { views, hash: hash.digest("hex").slice(0, 16) };
}

describe("the guide of a stored game below simulation version 4", () => {
  it.each([
    ["museum-night", MUSEUM, 3, 222, "967c54078d372ea2"],
    ["pharaoh-tiles", PHARAOH, 3, 100, "e2a8e8d39b97a692"],
    ["drowned-archive", DROWNED, undefined, 152, "8fd67f2a19e2b43c"],
    ["drowned-archive", DROWNED, 3, 152, "8fd67f2a19e2b43c"],
  ] as const)("%s says and marks what it did before", (_name, load, version, views, hash) => {
    expect(walk(load(), version)).toEqual({ views, hash });
  }, 180_000);
});

const seen = (sim: Sim) => ({ text: sim.state.guide?.instruction ?? "", x: sim.state.guide?.target?.x, y: sim.state.guide?.target?.y });

function putBlockOnPlate(sim: Sim, block: string, x: number, y: number): void {
  const save = JSON.parse(sim.save()) as { state: { entities: { variant: string; uid: string; x: number; y: number; obj: Record<string, number> }[] } };
  const e = save.state.entities.find((v) => v.uid === block)!;
  Object.assign(e.obj, { cx: Math.floor(x), cy: Math.floor(y) });
  Object.assign(e, { x, y });
  sim.load(JSON.stringify(save));
}

function lineIssues(sim: Sim, text: string): string[] {
  const s = structuredClone(sim.spec);
  s.objects[0] = { ...s.objects[0]!, id: "the_plate", name: "Pressure Plate", type: "pressure_plate" };
  s.quests[0]!.stages[0] = { ...s.quests[0]!.stages[0]!, text, objective: { type: "activate", ref: "the_plate", to: "", n: 1 } };
  return plainTextIssues(s).filter((i) => i.path === "quests[0].stages[0].text").map((i) => i.code);
}

describe("the guide of a stored game at simulation version 4", () => {
  it.each([
    ["museum-night, the Lower Vault", MUSEUM, "area-lower_vault", (sim: Sim) => sim.inject({ flags: { lower_vault_seal_3: true } }),
      { plate: [23.5, 17.5], block: "o7", at: [28.5, 21.5], text: "Push the block northwest onto the pressure plate in the Lower Vault." }],
    ["drowned-archive, the Upper Stacks", DROWNED, "", (sim: Sim) => sim.inject({ area: "upper_stacks", quests: { find_the_scribes: 1 } }),
      { plate: [22.5, 46.5], block: "o3", at: [29.5, 50.5], text: "Push the block northwest onto the pressure plate in the Upper Stacks." }],
  ] as const)("%s: the block is the step until it lies on the plate (#181)", (_name, load, state, before, want) => {
    const sim = simAt(load(), SIM_PLATE_BLOCK, state);
    before(sim);
    const [px, py] = want.plate;
    const push = { text: want.text, x: want.at[0], y: want.at[1] };
    sim.inject({ godMode: true, pos: { x: px, y: py + 2 } });
    idle(sim, 31);
    expect(seen(sim)).toEqual(push);
    sim.inject({ pos: { x: px, y: py } });
    idle(sim, 62);
    expect(seen(sim)).toEqual(push);
    putBlockOnPlate(sim, want.block, px, py);
    sim.inject({ pos: { x: px, y: py + 2 } });
    idle(sim, 31);
    const next = seen(sim).text;
    expect(next).not.toMatch(/pressure plate/);
    sim.inject({ pos: { x: px, y: py + 4 } });
    idle(sim, 62);
    expect(seen(sim).text).toBe(next);
    expect(lineIssues(sim, want.text)).toEqual([]);
    expect(lineIssues(sim, "Shadows gather.")).not.toEqual([]);
  });

  it("pharaoh-tiles, the Sand Gate: the scarab sealed in blocks is never the target (#299)", () => {
    const s = PHARAOH();
    const at = (version: number) => {
      const sim = simAt(s, version, "area-sand_gate");
      sim.inject({ area: "sand_gate", pos: { x: 51.6, y: 40.5 }, items: { golden_scarab: 5 }, quests: { find_scarabs: 4 } });
      idle(sim, 31);
      return sim;
    };
    expect(seen(at(3))).toMatchObject({ x: 56.5, y: 39.5 });
    const now = at(SIM_GUIDE_REACH);
    expect(seen(now)).toEqual({ text: "Open the Sand Gate Chest at the Sand Gate to get a Golden Scarab.", x: 53.5, y: 42.5 });
    expect(now.state.quests.find((q) => q.id === "find_scarabs")?.target).toMatchObject({ x: 53.5, y: 42.5 });
  });
});
