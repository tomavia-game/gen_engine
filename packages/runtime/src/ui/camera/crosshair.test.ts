import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { FeelCue } from "../../contracts";
import { HUD_AUTO_KITS } from "@gen/spec";
import { KIT_CSS } from "../kits/styles";
import { CROSSHAIR, Crosshair, crosshairCue, cueVars, type CrosshairPart } from "./Crosshair";

const PARTS: CrosshairPart[] = ["ring", "dot", "tick", "meter", "hint"];
const AUTO = [...HUD_AUTO_KITS];
const cue = (over: Partial<FeelCue> = {}): FeelCue => ({ stance: "stand", sprint: false, spread: 4, rest: 4, aim: 0, sights: true, swap: 1, ready: true, ...over });

const rules = (kit: string): { selector: string; body: string }[] =>
  [...KIT_CSS.matchAll(/([^{}]*\[data-gx-crosshair\][^{}]*)\{([^}]*)\}/g)]
    .map((m) => ({ selector: m[1]!.trim(), body: m[2]! }))
    .filter((r) => r.selector.includes(`[data-kit="${kit}"]`));

describe("the crosshair's parts have names", () => {
  const html = renderToStaticMarkup(createElement(Crosshair, { status: () => ({ show: true, hint: false, hitAge: -1, kill: false }) }));

  it("every child says which part it is", () => {
    const parts = [...html.matchAll(/data-part="([a-z]+)"/g)].map((m) => m[1]);
    expect(parts).toEqual(["ring", "dot", "tick", "tick", "tick", "tick", "meter", "hint"]);
    expect(html.match(/<div/g)!.length).toBe(parts.length + 1);
  });

  it("no skin picks a part by its position", () => {
    const all = [...KIT_CSS.matchAll(/[^{}]*\[data-gx-crosshair\][^{}]*\{/g)].map((m) => m[0]);
    expect(all.length).toBeGreaterThan(20);
    for (const sel of all) {
      expect(sel, sel).not.toMatch(/nth-child|nth-of-type|first-child|last-child|>div\b|\+/);
      for (const one of sel.split(",")) {
        const part = /\[data-gx-crosshair\](?:\[data-[a-z]+(?:="[a-z]+")?\])*>\[data-part="([a-z]+)"\]/.exec(one);
        expect(part, one).not.toBeNull();
        expect(PARTS, one).toContain(part![1]);
      }
    }
  });
});

describe("the crosshair reads the handling cue", () => {
  it("is at rest without handling, and still shows a reload", () => {
    expect(crosshairCue(null, undefined)).toEqual({ open: 1, gap: 0, aim: 0, sights: false, busy: "", progress: 1 });
    expect(crosshairCue(null, 0.4)).toMatchObject({ open: 1, busy: "reload", progress: 0.4 });
    expect(crosshairCue(undefined, 1).busy).toBe("");
  });

  it("opens with the spread and closes under the sights, inside its limits", () => {
    expect(crosshairCue(cue(), 1)).toMatchObject({ open: 1, gap: 0, busy: "" });
    const wide = crosshairCue(cue({ spread: 9 }), 1);
    expect(wide.open).toBeCloseTo(2.25);
    expect(wide.gap).toBeCloseTo(5 * CROSSHAIR.pxPerDegree);
    const tight = crosshairCue(cue({ spread: 1, aim: 1 }), 1);
    expect(tight.open).toBe(CROSSHAIR.openMin);
    expect(tight.gap).toBe(CROSSHAIR.gapMin);
    expect(tight.aim).toBe(1);
    expect(crosshairCue(cue({ spread: 90 }), 1)).toMatchObject({ open: CROSSHAIR.openMax, gap: CROSSHAIR.gapMax });
    expect(crosshairCue(cue({ spread: 1, rest: 0 }), 1).open).toBe(CROSSHAIR.openMax);
  });

  it("a weapon change comes before a reload", () => {
    expect(crosshairCue(cue({ swap: 0.3, ready: false }), 0.6)).toMatchObject({ busy: "swap", progress: 0.3 });
    expect(crosshairCue(cue(), 0.6)).toMatchObject({ busy: "reload", progress: 0.6 });
  });

  it("gives the skins plain numbers and stepped ones", () => {
    const v = cueVars(crosshairCue(cue({ spread: 6, swap: 0.6, ready: false }), 1));
    expect(v).toEqual({ "--gx-open": "1.5", "--gx-gap": "4.4px", "--gx-gap-step": "3px", "--gx-aim": "0", "--gx-busy": "0.6", "--gx-busy-step": "0.5" });
  });
});

describe("every kit answers the cue in its own form", () => {
  const busy = (kit: string) => rules(kit).filter((r) => r.selector.includes("[data-busy"));
  const spread = (kit: string) => rules(kit).filter((r) => /--gx-(gap|gap-step|open)\b/.test(r.body) || r.selector.includes("[data-open]"));

  it("each kit draws a weapon that is not ready and a spread that opened", () => {
    for (const kit of AUTO) {
      expect(busy(kit).length, kit).toBeGreaterThan(0);
      expect(spread(kit).length, kit).toBeGreaterThan(0);
    }
  });

  it("no two kits draw the busy weapon the same way", () => {
    const forms = AUTO.map((kit) => busy(kit).map((r) => `${r.selector.replace(/^.*\[data-gx-crosshair\]/, "")}{${r.body}}`).sort().join("|"));
    expect(new Set(forms).size).toBe(AUTO.length);
    const props = AUTO.map((kit) => new Set(busy(kit).flatMap((r) => r.body.split(";").map((d) => `${/data-part="([a-z]+)"/.exec(r.selector)![1]}:${d.trim()}`))));
    for (let i = 0; i < AUTO.length; i++) {
      for (let j = i + 1; j < AUTO.length; j++) {
        const shared = [...props[i]!].filter((p) => props[j]!.has(p)).length;
        const smaller = Math.min(props[i]!.size, props[j]!.size);
        expect(shared / smaller, `${AUTO[i]} and ${AUTO[j]}`).toBeLessThan(0.34);
      }
    }
  });

  it("each kit's weapon element shows the change or the reload as it goes", () => {
    for (const kit of AUTO) {
      const own = [...KIT_CSS.matchAll(/([^{}]*\.gk-weapon\.is-(?:swap|reload)[^{}]*)\{([^}]*)\}/g)].filter((m) => m[1]!.includes(`[data-kit="${kit}"]`));
      expect(own.some((m) => /--gk-busy(-step)?\b/.test(m[2]!)), kit).toBe(true);
    }
  });
});
