import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parseSpec, type GameSpec } from "@gen/spec";
import { buildWorld } from "@gen/worldgen";
import { probeChoices } from "./choices";
import { verify } from "../pipeline";

function hotelHeron(): GameSpec {
  const file = path.join(__dirname, "../../../../docs/study/2026-12-14/bundles/hotel-heron.json");
  return parseSpec((JSON.parse(readFileSync(file, "utf8")) as { spec: unknown }).spec);
}

describe("final-choice probe (#36)", () => {
  it("plays every accusation of the stored hotel-heron game: all three win, so the choice decides nothing", () => {
    const spec = hotelHeron();
    const { issues, outcomes } = probeChoices(spec, buildWorld(spec, spec.meta.seed), spec.meta.seed);
    expect(outcomes[0]!.outcomes.map((o) => o.mode)).toEqual(["won", "won", "won"]);
    expect(issues.map((i) => i.code)).toEqual(["choice.decides_nothing"]);
  });

  it("sees two outcomes once the wrong accusations lose", () => {
    const spec = hotelHeron();
    const pick = spec.dialogues.find((d) => d.id === "mr_bram_talk")!.nodes.find((n) => n.id === "pick")!;
    for (const c of pick.choices.slice(1)) {
      c.do = c.do.filter((a) => a.ref !== "accused");
      c.do.push({ do: "lose", ref: "", n: 0, at: "", text: "The guest is innocent. The case is lost. Try again." });
    }
    const { issues, outcomes } = probeChoices(spec, buildWorld(spec, spec.meta.seed), spec.meta.seed);
    expect(outcomes[0]!.outcomes.map((o) => o.mode)).toEqual(["won", "lost", "lost"]);
    expect(issues).toEqual([]);
  });

  it("as a verify stage, catches what the static check cannot: an outcome flag read only by a toast", async () => {
    const spec = hotelHeron();
    // A rule reads chose_wrong_guest, so the static check sees the flag used; the toast changes nothing.
    spec.rules.push({ id: "wrong_toast", on: "flag_set", ref: "chose_wrong_guest", n: 0, if: [], do: [{ do: "toast", ref: "", n: 0, at: "", text: "Hm." }], once: true });
    const { report } = await verify(spec, { seeds: [spec.meta.seed], noBalance: true });
    const hits = report.issues.filter((i) => i.code === "choice.decides_nothing");
    expect(hits).toHaveLength(1);
    expect(hits[0]!.message).toContain("Played every option");
  }, 60_000);
});
