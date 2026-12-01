/**
 * Both open-world reference games end to end on the real engine: static
 * verification passes with no fixes; the world generator builds them and the
 * world check passes on seeds 1 to 5; the sim plays 10,000 ticks of scripted
 * input on the generated world (walking, sprinting, fighting, talking, taking
 * missions, driving, weapon keys, day and night) with nothing in its log; and
 * every mission stage has an engine-written instruction and a target on the
 * generated world. Lives in verify because the sim does not depend on worldgen.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Button, NO_INPUT, type GameSpec, type InputFrame } from "@gen/spec";
import { OPEN_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { checkOpenWorldAll } from "@gen/worldgen/check/open";
import { Game } from "@gen/sim";
import { ID, missionTable } from "@gen/sim/open/missions/table";
import { staticCheck } from "../static";
import { describeIssues, errors } from "../testkit";

const NAMES = ["open_saltmarrow", "open_sundered_vale"] as const;
/** Objectives that may have no single place: escape always, craft when it needs no station. */
const NO_TARGET_OK = new Set(["escape", "craft"]);

/**
 * A restless player: answers every card, then cycles through walking to the
 * current target, fighting in circles, getting in and out of vehicles and
 * driving, weapon keys, and standing still. Deterministic in the tick.
 */
function scripted(g: Game, tick: number): InputFrame {
  const s = g.state;
  const every = (n: number) => tick % n === 0;
  switch (s.mode) {
    case "title": case "intro": return { ...NO_INPUT, ui: { type: "start" } };
    case "dialogue": return every(8) ? { ...NO_INPUT, ui: { type: "dialogue_advance" } } : NO_INPUT;
    case "offer": return { ...NO_INPUT, ui: { type: "accept" } };
    case "failed": return { ...NO_INPUT, ui: { type: "retry" } };
    case "menu": case "shop": case "levelup": return { ...NO_INPUT, ui: s.mode === "levelup" ? { type: "pick_upgrade", index: 0 } : s.mode === "menu" ? { type: "menu", menu: "" } : { type: "close" } };
    case "dead": return every(30) ? { ...NO_INPUT, ui: { type: "respawn" } } : NO_INPUT;
    default: break;
  }
  const phase = Math.floor(tick / 500) % 6;
  const ang = tick / 90;
  const circle = { moveX: Math.cos(ang), moveY: Math.sin(ang) };
  if (phase === 0) {
    const t = s.quests.find((q) => q.target)?.target ?? s.guide?.target;
    const p = g.player;
    if (t && t.area === g.area.id) {
      const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy) || 1;
      return { ...NO_INPUT, moveX: dx / d, moveY: dy / d, buttons: (d > 8 ? Button.Dash : 0) | (every(20) ? Button.Interact : 0) };
    }
    return { ...NO_INPUT, ...circle, buttons: every(20) ? Button.Interact : 0 };
  }
  if (phase === 1) return { ...NO_INPUT, ...circle, aimX: circle.moveX, aimY: circle.moveY, buttons: (every(6) ? Button.Attack : 0) | (every(45) ? Button.Secondary : 0) };
  if (phase === 2) return { ...NO_INPUT, moveX: Math.cos(ang / 4), moveY: Math.sin(ang / 4), buttons: tick % 500 < 40 && every(10) ? Button.Interact : 0 };
  if (phase === 3) return { ...NO_INPUT, moveX: Math.cos(ang / 3), moveY: Math.sin(ang / 3), buttons: (every(120) ? Button.Dash : 0) | (tick % 500 > 460 && every(10) ? Button.Interact : 0) };
  if (phase === 4) {
    const b = [Button.Next, Button.Prev, Button.Reload, Button.Item, Button.Special][Math.floor(tick / 12) % 5]!;
    return { ...NO_INPUT, buttons: tick % 12 < 2 ? b : 0, ...(every(100) ? { ui: { type: "menu", menu: "map" } } : {}) };
  }
  return NO_INPUT;
}

describe("open-world reference games end to end", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { warn = vi.spyOn(console, "warn").mockImplementation(() => {}); });
  afterEach(() => warn.mockRestore());

  for (const name of NAMES) {
    const spec = (): GameSpec => structuredClone(OPEN_FIXTURES[name]!);

    it(`${name}: static verification has no errors and applies no fixes`, () => {
      const { spec: out, issues } = staticCheck(spec());
      expect(errors(issues), describeIssues(issues)).toEqual([]);
      expect(issues.filter((i) => i.fixed), describeIssues(issues)).toEqual([]);
      expect(issues.filter((i) => i.severity === "warn"), describeIssues(issues)).toEqual([]);
      expect(out).toEqual(OPEN_FIXTURES[name]);
    });

    for (const seed of [1, 2, 3, 4, 5]) {
      it(`${name}, seed ${seed}: builds, passes the world check, and every mission stage is described and located`, () => {
        const s = spec();
        const world = buildWorld(s, seed);
        const rep = checkOpenWorldAll(s, world);
        expect(rep.issues.map((i) => `${i.kind}: ${i.what}`)).toEqual([]);
        expect(rep.ok).toBe(true);
        for (const r of missionTable(s, seed, world)) {
          expect(r.instruction, r.stage).toMatch(/^[A-Z].*[.!]$/);
          expect(r.instruction, r.stage).not.toMatch(ID);
          expect(r.fails, r.stage).not.toMatch(ID);
          if (!NO_TARGET_OK.has(r.type)) expect(r.target, `${r.stage} (${r.type}): ${r.instruction}`).not.toBe("");
        }
        expect(warn).not.toHaveBeenCalled();
      });
    }

    it(`${name}: 10,000 ticks of scripted play on the generated world log nothing`, () => {
      const s = spec();
      const g = new Game({ spec: s, world: buildWorld(s, 1), seed: 1, autostart: true });
      const modes = new Set<string>();
      for (let t = 0; t < 10_000; t++) {
        if (t === 5_000) g.inject({ hour: 21 });
        g.step(scripted(g, t));
        g.drainEvents();
        modes.add(g.state.mode);
      }
      expect(warn.mock.calls.map((c) => String(c[0]))).toEqual([]);
      expect(g.state.open, "still an open world").toBeDefined();
      // The script reached the world, not only the title.
      expect(modes.has("playing")).toBe(true);
      // It took the first mission at its giver.
      expect(modes.has("offer")).toBe(true);
      expect(g.state.quests.some((q) => g.d.quests.find((x) => x.id === q.id)?.state === "active")).toBe(true);
    }, 60_000);
  }
});
