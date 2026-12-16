/**
 * A local build of the no-fighting hotel that was refused because the bot stood in a conversation that leads back
 * to its own list of questions (#170): "Ask Ada" > "Talk to Ada and Bo" > "Ask Ada" ..., with "Leave the Baker's
 * Table" never taken. A person leaves; the bot now does too.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { verify } from "@gen/verify";
import { compile, type Authoring } from "./compile";

function authored(): Authoring {
  const j = JSON.parse(readFileSync(path.join(__dirname, "fixtures/hotel-w4-c.sections.json"), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}

describe("a conversation that leads back to its own questions", () => {
  it("the game has such a conversation: a list of questions, each answer leading back to the list, and one way out", () => {
    const d = compile(authored()).spec.dialogues.find((x) => x.id === "ada_and_bo_dialogue")!;
    const list = d.nodes.find((n) => n.id === "questions")!;
    expect(list.choices.some((c) => c.next === "end")).toBe(true);
    expect(d.nodes.some((n) => n.choices.some((c) => c.next === "questions"))).toBe(true);
  });

  it("the bot leaves it and wins the game on the seed the build failed on", async () => {
    const r = compile(authored());
    const { report } = await verify(r.spec, { seeds: [r.spec.meta.seed], noBalance: true });
    expect(report.playtests.length).toBeGreaterThan(0);
    expect(report.playtests.map((p) => p.outcome)).toEqual(report.playtests.map(() => "won"));
  }, 240_000);
});
