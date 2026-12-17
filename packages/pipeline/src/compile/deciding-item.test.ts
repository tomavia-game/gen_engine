/**
 * The deciding-choice repair reads the shape a real model wrote (the smoke detective, default
 * Claude models, 2026-12-14; sections in testdata-smoke-detective.json): the win hangs on a rule
 * "on accusation_made, if you hold the Pearl Clasp: win", a sibling rule without the Clasp only
 * shows a banner, and only "Accuse Valli" asks for the Clasp. That option is right; the others lose.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compile, type Authoring } from "./compile";

const load = (): Authoring => {
  const t = JSON.parse(readFileSync(new URL("./testdata-smoke-detective.json", import.meta.url), "utf8"));
  return { seed: t.seed, axes: t.axes, ...t.sections };
};

describe("deciding choice: the item a winning rule checks", () => {
  it("with no name in any win text, the option that asks for the Pearl Clasp is right and the others lose", () => {
    const a = load();
    // Take the thief's name out of every win text, so only the rule's shape can decide.
    const sk = a.skeleton as { rules: { do: { text: string }[] }[] };
    for (const r of sk.rules) for (const x of r.do) x.text = x.text.replace(/Valli/g, "the thief");
    const tables = a.tables as Record<string, unknown>;
    for (const k of Object.keys(tables)) if (typeof tables[k] === "string") tables[k] = (tables[k] as string).replace(/Valli/g, "the thief");
    const { spec, repairs } = compile(a);
    const node = spec.dialogues.find((d) => d.id === "dining_accusation")?.nodes.find((n) => n.id === "accuse");
    expect(node).toBeTruthy();
    const valli = node!.choices.find((c) => /Valli/.test(c.text))!;
    expect(valli.do.some((x) => x.do === "lose")).toBe(false);
    expect(valli.do.some((x) => x.do === "set_flag" && x.ref === "accusation_made")).toBe(true);
    // Six names were written: they are asked in two pages (#272), and a wrong name loses on either page.
    const pages = spec.dialogues.find((d) => d.id === "dining_accusation")!.nodes.filter((n) => /^accuse(_\d+)?$/.test(n.id));
    const names = pages.flatMap((n) => n.choices).filter((x) => x.text !== "Someone else");
    expect(names.length).toBe(6);
    for (const c of names.filter((x) => !/Valli/.test(x.text))) {
      expect(c.do.some((x) => x.do === "lose"), c.text).toBe(true);
      expect(c.do.some((x) => x.do === "set_flag" && x.ref === "accusation_made"), c.text).toBe(false);
    }
    // The bracket that said the result is gone from the label.
    expect(valli.text).toBe("Accuse Valli");
    expect(repairs.some((r) => /asks for the item the winning rule/.test(r))).toBe(true);
  });
});
