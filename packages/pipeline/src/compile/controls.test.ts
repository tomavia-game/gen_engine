import { describe, expect, it } from "vitest";
import { FIXTURES } from "@gen/spec/fixtures";
import { applyControls } from "./controls";

const side = FIXTURES.side_emberwake!;
const open = FIXTURES.open_saltmarrow!;

describe("applyControls", () => {
  it("leaves the spec as it was without controls", () => {
    const copy = structuredClone(side);
    expect(applyControls(side, undefined)).toBe(side);
    expect(side).toEqual(copy);
    expect(applyControls(side, {})).toBe(side);
  });

  it("writes a valid set, sparse, on the kind that was built", () => {
    const out = applyControls(side, { keyboard: { jump: ["KeyZ"], dash: ["ShiftLeft", "ShiftRight"] }, touch: { stick: "right" } });
    expect(out.controls).toEqual({ keyboard: { jump: ["KeyZ"] }, touch: { stick: "right" } });
    expect({ ...out, controls: undefined }).toEqual({ ...side, controls: undefined });
    expect("controls" in side).toBe(false);
    expect(applyControls(open, { keyboard: { map: ["KeyN"] } }).controls).toEqual({ keyboard: { map: ["KeyN"] } });
  });

  it("drops open-world controls on a side-view game and never writes an empty object", () => {
    expect(applyControls(side, { keyboard: { map: ["KeyN"], reload: ["KeyR"] }, gamepad: { craft: ["Up"] } })).toBe(side);
    const out = applyControls(side, { keyboard: { map: ["KeyN"], jump: ["KeyZ"] } });
    expect(out.controls).toEqual({ keyboard: { jump: ["KeyZ"] } });
  });
});
