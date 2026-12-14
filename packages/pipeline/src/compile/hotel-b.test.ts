/**
 * Round B's detective hotel (job 8spgc25rcdqj69pp), compiled from its authored sections: the faults
 * that made it fail on the live build, one test each.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { runStatic } from "@gen/verify";
import { compile, type Authoring } from "./compile";

function authored(): Authoring {
  const j = JSON.parse(readFileSync(path.join(__dirname, "fixtures/hotel-b.sections.json"), "utf8"));
  return { seed: j.seed, axes: j.axes, ...j.sections };
}
const errors = (spec: Parameters<typeof runStatic>[0]) => runStatic(spec).issues.filter((i) => i.severity === "error" && !i.fixed);

describe("round B's detective hotel", () => {
  it("showing the Pawn Ticket to Lucy early does not spend it: no softlock", () => {
    const r = compile(authored());
    const lucy = r.spec.dialogues.find((d) => d.id === "lucy_crane_talk")!;
    expect(lucy.nodes.flatMap((n) => n.do).some((a) => a.do === "take_item" && a.ref === "pawn_ticket")).toBe(false);
    expect(errors(r.spec).filter((i) => i.code === "progress.softlock").map((i) => i.message)).toEqual([]);
  });
});
