import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

function plan(prev: unknown, next: unknown): { ok: boolean; out: Record<string, string>; text: string } {
  const dir = mkdtempSync(join(tmpdir(), "ops-plan-"));
  writeFileSync(join(dir, "prev.json"), JSON.stringify(prev));
  writeFileSync(join(dir, "next.json"), JSON.stringify(next));
  const script = resolve(__dirname, "../../../infra/ops-plan.mjs");
  try {
    const text = execFileSync("node", [script, join(dir, "prev.json"), join(dir, "next.json")], { encoding: "utf8" });
    return { ok: true, text, out: Object.fromEntries(text.trim().split("\n").map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)])) };
  } catch (err) {
    return { ok: false, text: String((err as { stdout?: string }).stdout ?? ""), out: {} };
  }
}

const NOTHING = { delete: "", drafts: "", only: "", expect: "", republish: "", republishApply: "false", republishMark: "false", republishSim: "false", variants: "", variantsApply: "false", variantsDown: "", variantsDownApply: "false" };

describe("the ops request plan", () => {
  it("does nothing when the request did not change, whatever was left in it", () => {
    const left = { note: "x", deleteGames: ["aaaaaaaa1"], publishDrafts: "apply", publishDraftsCount: 3, republish: ["bbbbbbbb1"], republishApply: true };
    expect(plan(left, left).out).toEqual(NOTHING);
    expect(plan(left, { ...left, note: "y" }).out).toEqual(NOTHING);
  });

  it("deletes only the games newly listed", () => {
    expect(plan({ deleteGames: ["aaaaaaaa1"] }, { deleteGames: ["aaaaaaaa1", "cccccccc1"] }).out).toMatchObject({ delete: "cccccccc1" });
    expect(plan({}, { deleteGames: ["aaaaaaaa1", "cccccccc1"] }).out.delete).toBe("aaaaaaaa1,cccccccc1");
  });

  it("lists or publishes old drafts only when asked in this push, and every draft only with the dry run's count", () => {
    expect(plan({}, { publishDrafts: "dry-run" }).out).toMatchObject({ drafts: "dry-run" });
    expect(plan({ publishDrafts: "dry-run" }, { publishDrafts: "apply", publishDraftsCount: 7 }).out).toMatchObject({ drafts: "apply", expect: "7" });
    const noCount = plan({ publishDrafts: "dry-run" }, { publishDrafts: "apply" });
    expect(noCount.ok).toBe(false);
    expect(noCount.text).toContain("::error");
    expect(plan({}, { publishDrafts: ["dddddddd1", "eeeeeeee1"] }).out).toMatchObject({ drafts: "only", only: "dddddddd1,eeeeeeee1" });
    expect(plan({ publishDrafts: "apply", publishDraftsCount: 7 }, { publishDrafts: "apply", publishDraftsCount: 7, deleteGames: ["aaaaaaaa1"] }).out).toMatchObject({ drafts: "", delete: "aaaaaaaa1" });
  });

  it("republishes only when the list or the apply flag changed", () => {
    expect(plan({}, { republish: ["bbbbbbbb1"] }).out).toMatchObject({ republish: "bbbbbbbb1", republishApply: "false" });
    expect(plan({ republish: ["bbbbbbbb1"] }, { republish: ["bbbbbbbb1"], republishApply: true }).out).toMatchObject({ republish: "bbbbbbbb1", republishApply: "true" });
    expect(plan({ republish: ["bbbbbbbb1"], republishApply: true }, { republish: ["bbbbbbbb1"], republishApply: true, note: "later" }).out.republish).toBe("");
  });

  it("checks every published game on request, and never republishes them all", () => {
    expect(plan({}, { republish: "all" }).out).toMatchObject({ republish: "all", republishApply: "false" });
    expect(plan({}, { republish: "all", republishApply: true }).ok).toBe(false);
  });

  it("a check may be asked to record its verdicts, never together with apply", () => {
    expect(plan({ republish: "all" }, { republish: "all", republishMark: true }).out).toMatchObject({ republish: "all", republishMark: "true", republishApply: "false" });
    expect(plan({}, { republish: ["bbbbbbbb1"], republishApply: true, republishMark: true }).ok).toBe(false);
  });

  it("refuses a malformed request without printing anything to act on", () => {
    for (const bad of [{ deleteGames: ["../etc"] }, { republish: "everything" }, { publishDrafts: "yes" }, { publishDrafts: ["x; rm -rf"] }, { republish: ["bbbbbbbb1"], republishApply: "true" }]) {
      const r = plan({}, bad);
      expect(r.ok).toBe(false);
      expect(r.text).not.toMatch(/^(delete|drafts|republish)=/m);
    }
  });

  it("brings named games to the current simulation version, never with all, and says what it will do", () => {
    const dry = plan({}, { republish: ["z3kzksdssb3vbgi4"], republishSim: true });
    expect(dry.out).toMatchObject({ republish: "z3kzksdssb3vbgi4", republishApply: "false", republishSim: "true" });
    expect(dry.text).toContain("::notice title=Republish plan::dry run of z3kzksdssb3vbgi4 at the current simulation version");
    expect(plan({}, { republish: ["z3kzksdssb3vbgi4"], republishSim: true, republishApply: true }).out).toMatchObject({ republishApply: "true", republishSim: "true" });
    const all = plan({}, { republish: "all", republishSim: true });
    expect(all.ok).toBe(false);
    expect(all.text).toContain('republishSim goes with named games, never with republish "all"');
    expect(plan({}, { republishSim: true }).ok).toBe(false);
    expect(plan({}, { republish: ["z3kzksdssb3vbgi4"], republishSim: "yes" }).ok).toBe(false);
    expect(plan({}, { republish: ["z3kzksdssb3vbgi4"] }).out.republishSim).toBe("false");
    const left = { republish: ["z3kzksdssb3vbgi4"], republishSim: true, republishApply: true };
    expect(plan(left, { ...left, note: "later" }).out).toEqual(NOTHING);
  });
  it("publishes variant sets as a dry run unless apply is set, and only when this push asks", () => {
    const dry = plan({}, { publishVariants: ["hud-city", "feel-city"] });
    expect(dry.out).toMatchObject({ variants: "hud-city,feel-city", variantsApply: "false", variantsDown: "" });
    expect(dry.text).toContain("::notice title=Variants plan::dry run of publishing hud-city,feel-city");
    const asked = { publishVariants: ["hud-city", "feel-city"] };
    expect(plan(asked, { ...asked, publishVariantsApply: true }).out).toMatchObject({ variants: "hud-city,feel-city", variantsApply: "true" });
    expect(plan({}, { publishVariants: "all", publishVariantsApply: true }).out).toMatchObject({ variants: "all", variantsApply: "true" });
    const left = { publishVariants: ["hud-city"], publishVariantsApply: true };
    expect(plan(left, { ...left, note: "later", republish: "all" }).out).toMatchObject({ variants: "", variantsApply: "false", republish: "all" });
  });

  it("takes variant sets down by name only, and never the sets the same push publishes", () => {
    expect(plan({}, { unpublishVariants: ["hud-city"] }).out).toMatchObject({ variantsDown: "hud-city", variantsDownApply: "false", variants: "" });
    expect(plan({}, { unpublishVariants: ["hud-city"], unpublishVariantsApply: true }).out).toMatchObject({ variantsDown: "hud-city", variantsDownApply: "true" });
    expect(plan({}, { publishVariants: ["text-city"], unpublishVariants: ["hud-city"], unpublishVariantsApply: true }).out).toMatchObject({ variants: "text-city", variantsDown: "hud-city" });
    for (const bad of [
      { unpublishVariants: "all" },
      { publishVariants: ["hud-city"], unpublishVariants: ["hud-city"] },
      { publishVariants: "all", unpublishVariants: ["hud-city"] },
      { publishVariants: ["Hud City"] },
      { publishVariants: ["x; rm -rf"] },
      { publishVariants: "everything" },
      { publishVariants: ["hud-city"], publishVariantsApply: "true" },
    ]) {
      const r = plan({}, bad);
      expect(r.ok, JSON.stringify(bad)).toBe(false);
      expect(r.text).not.toMatch(/^(variants|variantsDown)=/m);
    }
  });
});
