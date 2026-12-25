import { describe, expect, it } from "vitest";
import { POWER_BINDINGS, controlIssues, controlsOf, hasPower, powerIssues, resolveControls, withPower } from "./controls";
import { CONTROL_DEVICES, type ControlKind } from "./controls";

const CONTROL_KINDS: readonly ControlKind[] = ["side", "top", "open"];
const signed = { signature: { power: "recall" } };

describe("the power's binding", () => {
  it("a game without a signature gets the controls it had", () => {
    const own = { keyboard: { jump: ["KeyZ"] } };
    for (const kind of CONTROL_KINDS) {
      expect(controlsOf(kind, {}), kind).toEqual({});
      expect(controlsOf(kind, { controls: own }), kind).toEqual(own);
      expect(hasPower(kind, {}), kind).toBe(false);
      expect(resolveControls(kind, {}).keyboard.power ?? [], kind).toEqual([]);
    }
  });

  it("a game with one has it bound on every device, clear of every other action", () => {
    for (const kind of CONTROL_KINDS) {
      const c = controlsOf(kind, signed);
      const r = resolveControls(kind, c);
      for (const device of CONTROL_DEVICES) {
        expect(r[device].power?.length, `${kind} ${device}`).toBe(1);
        if (POWER_BINDINGS[kind][device].length) expect(POWER_BINDINGS[kind][device], `${kind} ${device}`).toContain(r[device].power![0]);
      }
      expect(powerIssues(kind, c), kind).toEqual([]);
      expect(controlIssues(kind, c), kind).toEqual([]);
    }
  });

  it("when the game or the player took the power's key, both keep one", () => {
    const wanted = POWER_BINDINGS.side.keyboard[0]!;
    const c = withPower("side", { keyboard: { item: [wanted] } });
    const r = resolveControls("side", c).keyboard;
    expect(r.item).toEqual([wanted]);
    expect(r.power).toHaveLength(1);
    expect(r.power).not.toEqual([wanted]);
    expect(controlIssues("side", c)).toEqual([]);
  });

  it("keeps a key the player chose for it, and says so when it has none", () => {
    expect(resolveControls("side", withPower("side", { keyboard: { power: ["KeyU"] } })).keyboard.power).toEqual(["KeyU"]);
    expect(powerIssues("side", {}).map((i) => i.device).sort()).toEqual([...CONTROL_DEVICES].sort());
  });
});
