import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, parseSpec, type GameSpec, type InputFrame } from "@gen/spec";
import { REGIONAL_FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { createSim } from "@gen/sim";
import { playthrough } from "./playtest";

const MOVES: Record<string, GameSpec["player"]["abilities"][]> = {
  side: [[], ["dash", "double_jump", "wall_jump", "ground_pound", "swim"], ["dash", "glide", "stomp"]],
  top: [[], ["dash", "swim", "light"], ["sprint", "shield_block"]],
};

const PLAYED: Record<string, string[]> = {
  side_emberwake: ["9c4ca9a72145839c", "cb1eb93526dc3b27", "5270d1bdc3079ed0"],
  top_lanternfox: ["07cd0e68231f6ffd", "473ae93138451694", "d4622bcc9e95b2d8"],
};

const PROVED: Record<string, string> = {
  "side_emberwake 1": "575837c9b1d44379",
  "side_emberwake 7307": "561ad9f430d29dc6",
  "top_lanternfox 1": "44bde899689fdaa5",
  "top_lanternfox 7307": "b2f8d7795f966938",
};

const BUTTONS = [Button.Jump, Button.Jump, Button.Dash, Button.Attack, Button.Secondary, Button.Interact];
const withoutWords = (v: unknown) => JSON.stringify(v, (_key, x) => (typeof x === "string" && /\s/.test(x) ? "" : x));
const withoutDamageRecord = (v: unknown) => withoutWords(JSON.parse(JSON.stringify(v, (key, x) => (key === "hurt" ? undefined : x))));
const sha = (parts: string[]) => {
  const h = createHash("sha256");
  for (const p of parts) h.update(p);
  return h.digest("hex").slice(0, 16);
};

function mashed(spec: GameSpec): string {
  const sim = createSim({ spec, world: buildWorld(spec, spec.meta.seed), seed: 3, autostart: true });
  let r = 99;
  const rnd = () => (r = (Math.imul(r, 1664525) + 1013904223) >>> 0) / 4294967296;
  let frame: InputFrame = { ...NO_INPUT };
  const parts: string[] = [];
  for (let t = 0; t < 7200; t++) {
    const mode = sim.state.mode;
    if (t < 20) frame = { ...NO_INPUT, ui: { type: t % 2 ? "start" : "dialogue_advance" } };
    else if (mode === "offer") frame = { ...NO_INPUT, ui: { type: "decline" } };
    else if (mode === "dialogue") frame = { ...NO_INPUT, ui: { type: "dialogue_advance" } };
    else if (mode === "dead") frame = { ...NO_INPUT, ui: { type: "respawn" } };
    else if (mode !== "playing") frame = { ...NO_INPUT, ui: { type: "close" } };
    else if (t % 12 === 0 || frame.ui) {
      const a = rnd() * Math.PI * 2;
      let buttons = 0;
      for (const b of BUTTONS) if (rnd() < 0.3) buttons |= b;
      frame = { moveX: rnd() < 0.2 ? 0 : Math.cos(a), moveY: spec.meta.view === "side" ? 0 : Math.sin(a), aimX: Math.cos(a), aimY: 0, buttons };
    } else if (t % 12 === 6) frame = { ...frame, buttons: 0 };
    sim.step(frame);
    const ev = sim.drainEvents();
    if (t % 20 === 0) parts.push(withoutWords(sim.state), withoutWords(ev));
  }
  parts.push(withoutWords(JSON.parse(sim.save())));
  return sha(parts);
}

function proved(spec: GameSpec, seed: number): string {
  const { bot, run } = playthrough(spec, buildWorld(spec, spec.meta.seed), { seed, hints: { flags: new Set(), steps: [] } });
  return sha([withoutWords(run.result), withoutDamageRecord(run.regions), withoutWords(bot.sim.state)]);
}

describe("a side-view or top-view game without spec.feel", () => {
  for (const [name, recorded] of Object.entries(PLAYED)) {
    it(`${name} answers the same inputs exactly as before the handling models, with every movement ability`, () => {
      const base = parseSpec(REGIONAL_FIXTURES[name]);
      expect(base.feel).toBeUndefined();
      const got = MOVES[base.meta.view]!.map((abilities) => mashed({ ...base, player: { ...base.player, abilities } }));
      expect(got).toEqual(recorded);
    }, 240_000);
  }

  it("is played by the bot decision for decision as before", () => {
    const got = Object.fromEntries(Object.keys(PROVED).map((key) => {
      const [name, seed] = key.split(" ");
      return [key, proved(parseSpec(REGIONAL_FIXTURES[name!]), Number(seed))];
    }));
    expect(got).toEqual(PROVED);
  }, 240_000);
});
