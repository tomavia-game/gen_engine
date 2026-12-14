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
import { FLESH_CSS } from "./open/flesh/fleshStyle";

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

  it("the open world's Then line wraps to two lines at most, never one, and the pause summary shows it whole", () => {
    const r = rules(CLARITY_CSS, ".gx-cl-after");
    expect(r.length).toBeGreaterThan(1);
    for (const body of r) expect(body).not.toMatch(/white-space:\s*nowrap|text-overflow:\s*ellipsis/);
    const clamps = r.flatMap((body) => [...body.matchAll(/line-clamp:\s*(\d+)/g)].map((m) => Number(m[1])));
    expect(clamps.length).toBeGreaterThan(0);
    for (const n of clamps) expect(n).toBe(2);
    for (const body of rules(HUD_CSS, ".gx-sum-then")) expect(body).not.toMatch(CUTS);
    expect(rules(HUD_CSS, ".gx-sum-then").length).toBeGreaterThan(0);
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

  it("on touch the open world's top cards start below a boss bar that is up (review A2)", () => {
    const r = rules(FLESH_CSS, '.gx-ui[data-kind="touch"]:has(.gx-bc .gx-boss) .gx-ow .gx-fl-top');
    expect(r).toHaveLength(1);
    expect(r[0]).toMatch(/top:calc\(var\(--gx-et\) \+ 9\.6em\)/);
    // It must come after the plain touch rule to win at the same weight of selector or more.
    expect(FLESH_CSS.indexOf(":has(.gx-bc .gx-boss)")).toBeGreaterThan(FLESH_CSS.indexOf('.gx-ow[data-kind="touch"] .gx-fl-top{top:calc(var(--gx-et) + .4em)'));
  });

  it("a tall or narrow window gives the columns fixed shares that cannot meet (review A1)", () => {
    const m = /@container \(max-aspect-ratio:3\/2\)\{([^@]*?\.gx-quests\{[^}]*\})\s*\}/.exec(HUD_CSS);
    expect(m).toBeTruthy();
    const block = m![1]!;
    // Status ends at 22cqw from the left edge of the view (its own left offset taken off its width), the centre
    // column runs from 40cqw - 17cqw = 23cqw to 57cqw, the tracker is at most 28cqw.
    expect(block).toContain(".gx-tl{max-width:calc(22cqw - var(--gx-el))}");
    expect(block).toContain(".gx-tc{left:40cqw;width:min(30em,34cqw)}");
    expect(block).toContain(".gx-quests{max-width:min(21em,28cqw);min-width:min(13em,28cqw)}");
    // The rule comes after the one it replaces, or it would lose to it.
    expect(HUD_CSS.indexOf("@container (max-aspect-ratio:3/2)")).toBeGreaterThan(HUD_CSS.indexOf(".gx-tc{width:min(30em,44cqw,112cqw - 51em)}"));
  });
});
