import { describe, expect, it } from "vitest";
import { HUD_AUTO_KITS } from "@gen/spec";
import { HUD_CSS } from "../styles";
import { STICK_REST_EM, TOUCH_REACH_EM } from "../touchPlace";
import { SMALL_CSS } from "./css/small";
import { KIT_CSS } from "./styles";

const SMALLEST = [
  { name: "320x568", w: 320, h: 568 },
  { name: "360x640", w: 360, h: 640 },
  { name: "568x320", w: 568, h: 320 },
];

describe("small phones", () => {
  it("the stick and the widest set of buttons fit side by side on the smallest screens", () => {
    const m = /\.gx-touch\{[^}]*font-size:min\(1em,calc\(100cqw \/ ([\d.]+)\),calc\(100cqh \/ ([\d.]+)\)\)/.exec(HUD_CSS);
    expect(m).not.toBeNull();
    for (const s of SMALLEST) {
      const em = Math.min(s.w / Number(m![1]), s.h / Number(m![2]));
      expect((STICK_REST_EM + TOUCH_REACH_EM.x) * em, s.name).toBeLessThanOrEqual(s.w);
      expect(TOUCH_REACH_EM.y * em, s.name).toBeLessThan(s.h * 0.62);
    }
  });

  it("the rules for a small screen come after every skin and weigh as much as a skin's own", () => {
    const first = KIT_CSS.indexOf(".gx-root.gk[data-kit] ");
    expect(first).toBeGreaterThan(0);
    for (const id of HUD_AUTO_KITS) expect(KIT_CSS.lastIndexOf(`[data-kit="${id}"]`), id).toBeLessThan(first);
  });

  it("arranges a kit again only inside a size query, so a larger screen keeps its layout", () => {
    let depth = 0;
    for (const line of SMALL_CSS.split("\n")) {
      if (/data-kind="touch"/.test(line)) expect(depth, line.trim().slice(0, 80)).toBe(1);
      depth += (line.match(/\{/g)?.length ?? 0) - (line.match(/\}/g)?.length ?? 0);
    }
    expect(depth).toBe(0);
  });
});
