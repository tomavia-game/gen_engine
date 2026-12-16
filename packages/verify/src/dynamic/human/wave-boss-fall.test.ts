/**
 * #125 (Straw Sentinel, pumpkin-watch): the Stag shares the wave arena; each fall put it back to full health while the
 * waves ran on. Fixed in the sim by 39d9e713 (resetBoss keeps a boss's health and phase while its area still runs its
 * waves; boss/respawn.test.ts on a stand-in arena). This replays it on the stored game: from the study's saved state at
 * the Stag's entrance, the Stag is hurt to half, the player falls and respawns, and the Stag keeps its damage.
 */
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, parseSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";

const DATA = new URL("../../../../../docs/study/2026-12-14/data/pumpkin-watch/", import.meta.url);

describe("a fall in the Stag's wave arena (#125, stored game)", () => {
  it("the Stag keeps the damage done across the player's fall while the waves run on", () => {
    const b = JSON.parse(readFileSync(new URL("bundle.json", DATA), "utf8")) as { spec: unknown; balance: Record<string, number> };
    const dir = mkdtempSync(join(tmpdir(), "pw-states-"));
    execFileSync("tar", ["-xzf", new URL("states.tar.gz", DATA).pathname, "-C", dir]);
    const st = JSON.parse(readFileSync(join(dir, "states", "boss-harvest_moon_stag.json"), "utf8")) as { sim: string };
    const spec = parseSpec(b.spec);
    const sim = createSim({ spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed, balance: b.balance });
    sim.load(st.sim);
    const idle = () => sim.step(NO_INPUT);
    // Let the Stag's intro play out.
    for (let i = 0; i < 600 && !(sim.state.boss && sim.state.mode === "playing" && sim.state.boss.hp > 0); i++) idle();
    for (let i = 0; i < 240; i++) idle();
    // The Stag hurt to half and the player at one hit point: the next blow is a fall.
    const save = JSON.parse(sim.save()) as { state: { entities: { kind: string; hp: number; maxHp: number }[] } };
    const stag = save.state.entities.find((e) => e.kind === "boss")!;
    stag.hp = Math.round(stag.maxHp / 2);
    save.state.entities.find((e) => e.kind === "player")!.hp = 1;
    sim.load(JSON.stringify(save));
    const half = stag.hp;
    let fell = false;
    for (let i = 0; i < 60 * 120 && !fell; i++) {
      idle();
      fell = sim.state.mode === "dead";
    }
    expect(fell).toBe(true);
    // The waves run on: a wave is counted at the fall.
    for (let i = 0; i < 600 && sim.state.mode !== "playing"; i++) sim.step(i % 2 ? NO_INPUT : { ...NO_INPUT, buttons: Button.Attack });
    expect(sim.state.mode).toBe("playing");
    const after = (JSON.parse(sim.save()) as { state: { entities: { kind: string; hp: number; maxHp: number }[] } }).state.entities.find((e) => e.kind === "boss");
    expect(after, "the Stag is still in the arena").toBeDefined();
    expect(after!.hp).toBeLessThanOrEqual(half);
    expect(after!.hp).toBeLessThan(after!.maxHp);
  }, 120_000);
});
