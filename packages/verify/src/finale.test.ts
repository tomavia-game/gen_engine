import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Button, parseSpec, type GameSpec } from "@gen/spec";
import { createSim } from "@gen/sim";
import { buildWorld } from "@gen/worldgen";
import { finaleEarly } from "./finale";
import { staticCheck } from "./static";

const stored = (): GameSpec => parseSpec(JSON.parse(readFileSync(new URL("../../../docs/study/2026-12-23/bundles/pharaoh-tiles.json", import.meta.url), "utf8")).spec);
const act = (a: { do: string; ref?: string; text?: string }) => ({ ref: "", n: 0, at: "", text: "", ...a });
const gated = (): GameSpec => {
  const s = JSON.parse(JSON.stringify(stored()));
  s.objects.find((o: { id: string }) => o.id === "sun_disc").gate = { kind: "flag", ref: "finale_sun_disc", n: 1 };
  s.quests[0].stages[4].then.push(act({ do: "set_flag", ref: "finale_sun_disc" }));
  s.rules.push({ id: "finale_sun_disc_waits", on: "enter_landmark", ref: "golden_sun_disc", n: 0, if: [{ test: "flag", ref: "finale_sun_disc", op: "not", n: 0 }], do: [act({ do: "toast", text: "Not yet." })], once: true });
  return parseSpec(s);
};

function play(spec: GameSpec) {
  const sim = createSim({ spec, world: buildWorld(spec, spec.meta.seed), seed: spec.meta.seed });
  const idle = { moveX: 0, moveY: 0, aimX: 0, aimY: 0, buttons: 0 };
  const step = (n: number, buttons = 0) => { for (let i = 0; i < n; i++) sim.step({ ...idle, buttons: buttons && i % 20 < 4 ? buttons : 0 }); };
  sim.step({ ...idle, ui: { type: "start" } });
  for (let k = 0; k < 8; k++) { sim.step({ ...idle, ui: { type: "dialogue_advance" } }); step(10); }
  const at = { area: "hall_of_the_sun", pos: { x: 34.2, y: 12.8 } };
  const said: string[] = [];
  const hear = () => { for (const e of sim.drainEvents()) if (e.t === "toast" || e.t === "banner") said.push(e.text); };
  return {
    sim, said,
    use(quest: number, items: Record<string, number> = {}) {
      sim.inject({ ...at, quests: { find_scarabs: quest }, items });
      step(30); hear();
      step(60, Button.Interact); hear();
      return !!sim.state.flags.sun_disc_lit;
    },
  };
}

describe("the object the game ends on (#303)", () => {
  it("used at the start, the stored game's disc works, and the check says so", () => {
    const s = stored();
    expect(staticCheck(s).issues.filter((i) => i.code === "finale.early").map((i) => [i.severity, i.path])).toEqual([["warn", "quests[0].stages[5].objective"]]);
    expect(play(s).use(1)).toBe(true);
  });

  it("with a flag gate the step before sets, it is refused at the start and ends the game at its step", () => {
    const s = gated();
    expect(finaleEarly(s)).toBeNull();
    const p = play(s);
    expect(p.use(1)).toBe(false);
    expect(p.said).toContain("Not yet.");
    expect(p.use(4, { jackal_key: 1, oil_lamp: 1, golden_scarab: 7 })).toBe(true);
    expect(p.sim.state.mode).toBe("won");
  });

  it("a way that is shut until then, a hidden object or an altar that takes its own item is no finding", () => {
    const shut = stored();
    for (const r of shut.regions) for (const c of r.connections) if (c.to === "hall_of_the_sun" || r.id === "hall_of_the_sun") c.gate = { kind: "items", ref: "golden_scarab", n: 6 } as never;
    const hidden = stored();
    hidden.objects.find((o) => o.id === "sun_disc")!.hidden = true;
    const own = stored();
    own.objects.find((o) => o.id === "sun_disc")!.item = "oil_lamp";
    for (const s of [shut, hidden, own]) expect(finaleEarly(s)).toBeNull();
  });
});
