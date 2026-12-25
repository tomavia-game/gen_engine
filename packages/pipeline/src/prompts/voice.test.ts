import { describe, expect, it } from "vitest";
import { varietyBlock, voiceBlock } from "@gen/design";
import type { JsonRequest, Models } from "../providers/types";
import { withTextStyle, writesText } from "./voice";

function recorder(): { models: Models; seen: JsonRequest[] } {
  const seen: JsonRequest[] = [];
  const models = {
    json: async (req: JsonRequest) => (seen.push(req), {}),
    vision: async () => ({}),
    moderate: async () => ({ flagged: false, categories: [] }),
    image: async () => ({}),
    routing: () => ({ notes: [] }),
  } as unknown as Models;
  return { models, seen };
}

const req = (label: string): JsonRequest => ({ role: "mid", label, system: "SYSTEM", user: "USER", schema: { type: "object" }, schemaName: label, timeoutMs: 1000 });

describe("the voice block on writing calls", () => {
  it("is added to the end of the user message of a stage that writes, and the system prompt stays as it was", async () => {
    const style = { voice: "gruff", density: "lean" } as const;
    const { models, seen } = recorder();
    const m = withTextStyle(models, style);
    for (const label of ["brief", "story", "skeleton_world", "narrative", "tables", "encounters", "missions_act2", "repair_narrative", "revise_narrative", "streets"]) await m.json(req(label));
    for (const q of seen) {
      expect(q.system, q.label).toBe("SYSTEM");
      expect(q.user, q.label).toBe(`USER\n\n${voiceBlock(style)}`);
    }
  });

  it("is not added to a call that judges, sorts or matches", async () => {
    const { models, seen } = recorder();
    const m = withTextStyle(models, { voice: "dry", density: "bare" });
    for (const label of ["intake", "comprehension", "comprehension_missions", "asset_match", "visual", "content_review", "pace_check", "revise_triage", "revise_check", "revise_look", "text_repair"]) {
      expect(writesText(label), label).toBe(false);
      await m.json(req(label));
    }
    for (const q of seen) expect(q.user, q.label).toBe("USER");
  });

  it("deals names and habits to the calls that name things, and to no other", async () => {
    const style = { voice: "warm", density: "lean", rules: 2 } as const;
    const { models, seen } = recorder();
    const m = withTextStyle(models, style, "game|7");
    for (const label of ["brief", "story", "skeleton_people", "missions_act1", "narrative", "tables"]) await m.json(req(label));
    for (const q of seen) expect(q.user.includes(varietyBlock("game|7")), q.label).toBe(!["narrative", "tables"].includes(q.label));
  });

  it("changes nothing for a game without a written style or with the full density", () => {
    const { models } = recorder();
    expect(withTextStyle(models, null)).toBe(models);
    expect(withTextStyle(models, { voice: "plain", density: "full" })).toBe(models);
  });
});
