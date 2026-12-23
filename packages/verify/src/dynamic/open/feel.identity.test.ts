import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { Button, NO_INPUT, parseSpec, type InputFrame } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { buildWorld } from "@gen/worldgen";
import { createSim } from "@gen/sim";

const RECORDED: Record<string, string> = {
  side_emberwake: "1f280f3b3487d025",
  top_lanternfox: "abd808bcdb4fe928",
  open_saltmarrow: "8b5d8c26a4f5a453",
  open_sundered_vale: "e2647ad4bd746ffe",
};

const BUTTONS = [Button.Attack, Button.Dash, Button.Interact, Button.Jump, Button.Secondary, Button.Special, Button.Next, Button.Prev, Button.Reload, Button.Sneak, Button.Item];

export function scriptedRun(name: string, ticks = 5400): string {
  const spec = parseSpec(FIXTURES[name]);
  const world = buildWorld(spec, 1);
  const sim = createSim({ spec, world, seed: 1, autostart: true });
  if (name === "open_saltmarrow") sim.inject({ items: { pistol_item: 1, smg_item: 1, shotgun_item: 1, pistol_ammo: 3, smg_ammo: 3, shells: 3 }, noTutorial: true });
  let r = 12345;
  const rnd = () => {
    r = (Math.imul(r, 1664525) + 1013904223) >>> 0;
    return r / 4294967296;
  };
  const h = createHash("sha256");
  let frame: InputFrame = { ...NO_INPUT };
  for (let t = 0; t < ticks; t++) {
    const mode = sim.state.mode;
    if (t < 30) frame = { ...NO_INPUT, ui: { type: t % 2 ? "start" : "dialogue_advance" } };
    else if (mode === "offer") frame = { ...NO_INPUT, ui: { type: "decline" } };
    else if (mode === "dialogue") frame = { ...NO_INPUT, ui: { type: "dialogue_advance" } };
    else if (mode === "dead") frame = { ...NO_INPUT, ui: { type: "respawn" } };
    else if (mode === "failed") frame = { ...NO_INPUT, ui: { type: "retry" } };
    else if (mode === "menu" || mode === "shop") frame = { ...NO_INPUT, ui: { type: "close" } };
    else if (t % 20 === 0 || frame.ui) {
      const a = rnd() * Math.PI * 2;
      const still = rnd() < 0.15;
      let buttons = 0;
      for (const b of BUTTONS) if (rnd() < 0.22) buttons |= b;
      frame = { moveX: still ? 0 : Math.cos(a), moveY: still ? 0 : Math.sin(a), aimX: Math.cos(a * 3), aimY: Math.sin(a * 3), buttons };
      if (spec.open && rnd() < 0.5) frame.look = a * 0.5;
    } else if (t % 20 === 7) frame = { ...frame, buttons: frame.buttons & ~(Button.Jump | Button.Next | Button.Prev | Button.Reload) };
    sim.step(frame);
    const ev = sim.drainEvents();
    if (t % 300 === 299) h.update(JSON.stringify(sim.state)).update(JSON.stringify(ev));
  }
  h.update(sim.save());
  return h.digest("hex").slice(0, 16);
}

describe("a game without spec.feel", () => {
  for (const name of Object.keys(RECORDED)) {
    it(`${name} plays a scripted minute exactly as before the handling models`, () => {
      const spec = parseSpec(FIXTURES[name]);
      expect(spec.feel).toBeUndefined();
      expect(scriptedRun(name)).toBe(RECORDED[name]);
    }, 120_000);
  }
});
