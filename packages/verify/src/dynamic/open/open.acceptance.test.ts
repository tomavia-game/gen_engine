import { execFile } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { FEEL_MODEL_IDS, SIM_VERSION } from "@gen/spec";

const run = promisify(execFile);
const script = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "scripts", "open-acceptance.ts");

interface Row {
  fixture: string;
  seed: number;
  cpuMs: number;
  runs: { quest: string; kind: string; outcome: string; seconds: number; drills: number; unplayed?: number[]; note: string }[];
  ladder: { outcome: string; at: Record<string, number> } | null;
  escapes: { stars: number; outcome: string; note: string }[];
  traffic: { cars: number; moving: number; share: number };
}

async function accept(fixture: string, seeds: number[], drill = false, feel = "", sim = 0): Promise<Row[]> {
  const args = [fixture, seeds.join(","), ...(drill ? ["drill"] : []), ...(feel ? [`feel=${feel}`] : []), ...(sim ? [`sim=${sim}`] : [])];
  const { stdout } = await run(process.execPath, ["--import", "tsx", script, ...args], { cwd: dirname(script), maxBuffer: 1 << 24 });
  return stdout.trim().split("\n").filter((l) => l.startsWith("{")).map((l) => JSON.parse(l) as Row);
}

describe.runIf(process.env.GEN_OPEN_ACCEPTANCE === "1")("open-world acceptance", () => {
  it("passes every story mission and the finale of both fixtures and the survival ladder on seeds 1 to 5", async () => {
    const [city, vale] = await Promise.all([accept("open_saltmarrow", [1, 2, 3, 4, 5]), accept("open_sundered_vale", [1, 2, 3, 4, 5])]);
    for (const r of [...city!, ...vale!]) {
      for (const m of r.runs) {
        if (m.kind !== "story" && m.kind !== "finale") continue;
        expect(m.outcome, `${r.fixture} seed ${r.seed} ${m.quest}: ${m.note}`).toBe("done");
        expect(m.unplayed ?? [], `${r.fixture} seed ${r.seed} ${m.quest}: stages that passed as they began`).toEqual([]);
      }
      expect(r.cpuMs, `${r.fixture} seed ${r.seed}`).toBeLessThan(70_000);
    }
    for (const r of city!) expect(r.traffic.share, `seed ${r.seed} ${JSON.stringify(r.traffic)}`).toBeGreaterThanOrEqual(0.5);
    for (const r of city!) expect(r.escapes.map((e) => `${e.stars} ${e.outcome} ${e.note}`.trim()), `seed ${r.seed}`).toEqual(["3 done", "5 done"]);
    for (const r of vale!) {
      expect(r.ladder?.outcome, `seed ${r.seed}`).toBe("done");
      expect(Math.max(...Object.values(r.ladder!.at))).toBeLessThan(1800);
    }
  }, 1_500_000);

  it("finishes every story mission after a forced fail and Retry of each failable stage, both fixtures, seeds 1 to 5", async () => {
    const [city, vale] = await Promise.all([accept("open_saltmarrow", [1, 2, 3, 4, 5], true), accept("open_sundered_vale", [1, 2, 3, 4, 5], true)]);
    let drills = 0;
    for (const r of [...city!, ...vale!]) {
      for (const m of r.runs) {
        if (m.kind !== "story" && m.kind !== "finale") continue;
        drills += m.drills;
        expect(m.outcome, `${r.fixture} seed ${r.seed} ${m.quest} (drilled ${m.drills}): ${m.note}`).toBe("done");
      }
    }
    expect(drills).toBeGreaterThanOrEqual(5 * 4);
  }, 1_500_000);
});

const FEEL_SEEDS = [1, 2, 3];

function lost(r: Row, city: boolean): string[] {
  const out: string[] = [];
  for (const m of r.runs) {
    if (m.kind !== "story" && m.kind !== "finale") continue;
    if (m.outcome !== "done") out.push(`${r.fixture} seed ${r.seed} ${m.quest}: ${m.note}`);
    else if (m.unplayed?.length) out.push(`${r.fixture} seed ${r.seed} ${m.quest}: stages ${m.unplayed.join(",")} passed as they began`);
  }
  if (city) {
    const escapes = r.escapes.map((e) => `${e.stars} ${e.outcome} ${e.note}`.trim());
    if (escapes.join("|") !== "3 done|5 done") out.push(`${r.fixture} seed ${r.seed} escapes: ${escapes.join(", ")}`);
  } else if (r.ladder?.outcome !== "done") out.push(`${r.fixture} seed ${r.seed} ladder: ${r.ladder?.outcome}`);
  return out;
}

describe.runIf(process.env.GEN_OPEN_ACCEPTANCE === "1" && process.env.GEN_ACCEPT_FEEL === "1")("open-world acceptance under every handling model", () => {
  for (const model of FEEL_MODEL_IDS) {
    it(`proves both fixtures with the ${model} model under the rules a new game gets, seeds ${FEEL_SEEDS.join(", ")}: every story mission, the finale, the escapes and the ladder`, async () => {
      const [city, vale] = await Promise.all([accept("open_saltmarrow", FEEL_SEEDS, false, model, SIM_VERSION), accept("open_sundered_vale", FEEL_SEEDS, false, model, SIM_VERSION)]);
      expect(city!.length).toBe(FEEL_SEEDS.length);
      expect(vale!.length).toBe(FEEL_SEEDS.length);
      expect([...city!.flatMap((r) => lost(r, true)), ...vale!.flatMap((r) => lost(r, false))]).toEqual([]);
    }, 1_500_000);
  }
});
