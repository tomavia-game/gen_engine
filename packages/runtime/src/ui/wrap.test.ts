/**
 * #141 and #140: HUD lines that say what to do wrap instead of being cut with an ellipsis or a
 * line clamp: the tracker's quest title, the open world's "Then" line and the "Inside <place>"
 * label under the minimap. The repo has no DOM test environment, so the layout itself is
 * measured in headless Chromium by scripts/hud-layout.mjs (every UI theme, desktop and phone);
 * this pins the rules that make it so, and the pure label helper.
 */
import { describe, expect, it } from "vitest";
import { HUD_CSS } from "./styles";
import { OPEN_CSS } from "./open/styles";
import { CLARITY_CSS } from "./open/flesh/ClarityHud";
import { placeLabel } from "./open/status";

/** Every declaration block whose selector list names `selector` exactly. */
function rules(css: string, selector: string): string[] {
  const out: string[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (let m = re.exec(css); m; m = re.exec(css)) {
    const sels = m[1]!.split(",").map((s) => s.replace(/\/\*[\s\S]*?\*\//g, "").trim());
    if (sels.includes(selector)) out.push(m[2]!);
  }
  return out;
}
const CUTS = /white-space:\s*nowrap|text-overflow:\s*ellipsis|line-clamp/;

describe("lines that wrap rather than cut (#141, #140)", () => {
  it("the tracker's quest title wraps", () => {
    const r = rules(HUD_CSS, ".gx-quest-title span");
    expect(r.length).toBeGreaterThan(0);
    for (const body of r) expect(body).not.toMatch(CUTS);
  });

  it("the open world's Then line has no line clamp, on any screen", () => {
    const r = rules(CLARITY_CSS, ".gx-cl-after");
    expect(r.length).toBeGreaterThan(1);
    for (const body of r) expect(body).not.toMatch(CUTS);
  });

  it("the place label under the minimap wraps", () => {
    const r = rules(OPEN_CSS, ".gx-ow-place");
    expect(r.length).toBeGreaterThan(0);
    for (const body of r) expect(body).not.toMatch(CUTS);
  });

  it("the vehicle card's name wraps", () => {
    const r = rules(OPEN_CSS, ".gx-ow-car-head span");
    expect(r.length).toBeGreaterThan(0);
    for (const body of r) expect(body).not.toMatch(CUTS);
  });

  it("a place label longer than one pill line takes the two-line style", () => {
    expect(placeLabel("Velvet Room", "Pier Row")).toEqual({ text: "Inside Velvet Room", long: true });
    expect(placeLabel("", "Pier Row")).toEqual({ text: "Pier Row", long: false });
    expect(placeLabel("Gull Hall", "Old Quarter")).toEqual({ text: "Inside Gull Hall", long: false });
  });
});
