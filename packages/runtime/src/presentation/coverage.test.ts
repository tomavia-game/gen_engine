import { describe, expect, it } from "vitest";
import { VISUAL_STATES } from "@gen/spec";
import { NOT_IN_WORLD, PRESENTERS, PRESENTATION_STRICT, RENDERERS, coverageTable, isStrict, markdownReport, tally } from "./coverage";
import { codeOf, evaluate, readSimText } from "./run";
import { checkContract, inlineImported, parseSimContract, requiredRowIds } from "./source";

const simText = readSimText();
const ev = evaluate(simText);
const table = coverageTable();

/** Put a line into the SimEvent union, right after its declaration. */
const withEvent = (line: string) => simText.replace(/export type SimEvent\s*=/, (m) => `${m}\n  | ${line}`);
const withFlag = (key: string) => simText.replace(/export const Flag\s*=\s*\{/, (m) => `${m}\n  ${key}: 1 << 30,`);

describe("presentation coverage: the table follows the sim contract", () => {
  it("reads every SimEvent kind, Flag key and Anim value from sim.ts", () => {
    const c = ev.contract;
    expect(c.events.length).toBeGreaterThan(50);
    expect(c.events.map((e) => e.kind)).toEqual(expect.arrayContaining(["hit", "explosion", "vehicle", "lesson"]));
    expect(c.events.find((e) => e.kind === "vehicle")!.discs.state).toContain("wreck");
    expect(c.events.find((e) => e.kind === "move_fx")!.discs.fx).toContain("ground_pound");
    expect(c.events.find((e) => e.kind === "clock")!.discs.phase).toEqual(["dawn", "day", "dusk", "night"]);
    expect(c.events.find((e) => e.kind === "explosion")!.world).toBe(true);
    expect(c.events.find((e) => e.kind === "toast")!.world).toBe(false);
    expect(c.flags).toContain("Wrecking");
    expect(c.anims).toContain("dead");
  });

  it("has a row for every event kind and discriminator value, every flag and every anim, and no stale rows", () => {
    expect(ev.check.missing, "add a row to presentation/coverage.ts for each").toEqual([]);
    expect(ev.check.stale, "rows for kinds, values or flags that are not in sim.ts (mark them planned if they are coming)").toEqual([]);
  });

  it("has a row for every VISUAL_STATES entry, read from the table", () => {
    const ids = table.filter((r) => r.family === "visual").map((r) => r.id);
    expect(ids).toEqual(VISUAL_STATES.map((v) => `visual:${v.id}`));
  });

  it("fails for a SimEvent kind added without a row", () => {
    const fake = parseSimContract(withEvent(`{ t: "zz_fake"; id: number; x: number; y: number }`));
    expect(checkContract(fake, table).missing).toEqual(["event:zz_fake"]);
  });

  it("demands one row per value of a new discriminated kind, `stage` included", () => {
    const fake = parseSimContract(withEvent(`{ t: "zz_staged"; id: number; stage: "a" | "b"; x: number; y: number }`));
    expect(checkContract(fake, table).missing).toEqual(["event:zz_staged:a", "event:zz_staged:b"]);
    const value = parseSimContract(simText.replace(`"horn" | "siren_on"`, `"horn" | "zz_new" | "siren_on"`));
    expect(checkContract(value, table).missing).toEqual(["event:vehicle:zz_new"]);
  });

  it("fails for a Flag key or Anim value added without a row", () => {
    expect(checkContract(parseSimContract(withFlag("ZzFake")), table).missing).toEqual(["flag:ZzFake"]);
    const anim = parseSimContract(simText.replace(`| "spawn";`, `| "spawn" | "zz_pose";`));
    expect(checkContract(anim, table).missing).toEqual(["anim:zz_pose"]);
  });

  it("skips planned rows until their kind lands, then holds them like any other", () => {
    // destruct and Flag.Wrecked were written as planned rows before stream C landed them; they are normal rows now.
    expect(table.filter((r) => r.planned).map((r) => r.id)).toEqual([]);
    const soon = [...table, { id: "event:zz_soon:a", planned: "a later stream" }, { id: "flag:ZzSoon", planned: "a later stream" }];
    const before = checkContract(ev.contract, soon);
    expect(before.waiting).toEqual(["event:zz_soon:a", "flag:ZzSoon"]);
    expect(before.stale).toEqual([]);
    const landed = checkContract(parseSimContract(withFlag("ZzSoon")), soon);
    expect(landed.waiting).toEqual(["event:zz_soon:a"]);
    expect(ev.check.waiting).toEqual([]);
    expect(requiredRowIds(ev.contract).events).toContain("event:destruct:gone");
  });

  it("reads a union member whose payload is an imported interface", () => {
    const text = inlineImported(`export type SimEvent =\n  | ({ t: "zz" } & import("./zz").ZzEvent)\n  | { t: "b"; n: number };`,
      () => `export const STEPS = ["one", "two"] as const;\nexport type Step = (typeof STEPS)[number];\nexport interface ZzEvent { id: number; stage: Step | "three"; x: number; y: number; }`);
    const m = /\{ t: "zz";[^{}]*\}/.exec(text)![0];
    expect(m).toContain(`stage: "one" | "two" | "three"`);
    expect(() => inlineImported(`| ({ t: "zz" } & import("./zz").Nope)`, () => "")).toThrow();
  });
});

describe("presentation coverage: rules of the table", () => {
  it("gives every row at least one cell that is not a waiver", () => {
    const bad = ev.rows.filter((r) => PRESENTERS.every((p) => r.cells[p].how === "waived")).map((r) => r.id);
    expect(bad).toEqual([]);
  });

  it("never waives a world-space event in a renderer as 'not in the world'", () => {
    const world = new Set(ev.contract.events.filter((e) => e.world).map((e) => e.kind));
    const bad: string[] = [];
    for (const r of ev.rows) {
      const kind = r.id.startsWith("event:") ? r.id.split(":")[1]! : "";
      if (!world.has(kind)) continue;
      for (const p of RENDERERS) {
        const c = r.cells[p];
        if (c.how === "waived" && c.why === NOT_IN_WORLD) bad.push(`${r.id} ${p}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("gives every waiver and gap a reason", () => {
    for (const r of table) for (const p of PRESENTERS) {
      const c = r.cells[p];
      if (c.how === "waived") expect(c.why.length, `${r.id} ${p}`).toBeGreaterThan(8);
      if (c.how === "gap") expect(c.note.length, `${r.id} ${p}`).toBeGreaterThan(8);
    }
  });

  it("probes the open worlds through the shared effect handlers, which both renderers call for every event", () => {
    expect(codeOf("render2d/Renderer2D.ts")).toMatch(/for \(const ev of events\) \{\s*this\.fx\.handle\(ev\);/);
    expect(codeOf("render3d/Renderer3D.ts")).toMatch(/for \(const ev of events\) \{\s*this\.fx\.handle\(ev\);/);
  });

  it("runs the 2D open-world flesh layer that the flesh2d and look2d probes test", () => {
    // Renderer2D hands the open scene its effects, overlay and events; the scene runs the layer; the entity layer applies topLook.
    expect(codeOf("render2d/Renderer2D.ts")).toMatch(/buildOpenScene\([^)]*\{ fx: this\.fx, overlay: this\.entities\.overlay \}\)/);
    expect(codeOf("render2d/Renderer2D.ts")).toMatch(/this\.cur\.open\?\.frame\([^)]*, events\)/);
    expect(codeOf("render2d/open/index.ts")).toMatch(/fl\.frame\(state, events, dt, flesh\?\.fx/);
    expect(codeOf("render2d/open/flesh2d/layer.ts")).toMatch(/fleshEvent\(fx, ev, w\)[\s\S]*planFlesh\(state, this\.plan(, this\.sky)?\)/);
    expect(codeOf("render2d/entities.ts")).toMatch(/topLook\(top \? e\.flags : 0/);
  });
});

describe("presentation coverage: probes and source checks", () => {
  const live = ev.results.filter((r) => {
    const c = ev.rows.find((x) => x.id === r.row)!.cells[r.presenter];
    return c.how === "probe" || c.how === "source";
  });
  it.each(live.map((r) => [`${r.row} ${r.presenter}`, r] as const))("%s", (_name, r) => {
    expect(r.ok, r.detail).toBe(true);
  });
});

describe("presentation coverage: gaps", () => {
  it("reports the gaps, and fails on them in strict mode", () => {
    const t = tally(ev.rows);
    const gaps = ev.rows.flatMap((r) => PRESENTERS.filter((p) => r.cells[p].how === "gap").map((p) => `${p.padEnd(6)} ${r.id}`));
    console.log(`presentation coverage: ${t.rows} rows, ${t.probe} probes, ${t.source} source checks, ${t.waived} waivers, ${t.gap} gaps${isStrict() ? " (strict)" : ""}\n${gaps.join("\n")}`);
    expect(gaps.length).toBe(t.gap);
    if (isStrict()) expect(gaps, "PRESENTATION_STRICT: fill these gaps").toEqual([]);
  });

  it("is strict by default and in report mode with PRESENTATION_STRICT=0", () => {
    expect(PRESENTATION_STRICT).toBe(true);
    expect(isStrict({})).toBe(true);
    expect(isStrict({ PRESENTATION_STRICT: "1" })).toBe(true);
    expect(isStrict({ PRESENTATION_STRICT: "0" })).toBe(false);
  });

  it("renders the markdown report", () => {
    const md = markdownReport(ev.rows);
    expect(md).toContain("## Gaps by presenter");
    expect(md.split("\n").filter((l) => l.startsWith("| `")).length).toBe(ev.rows.length);
  });
});
