import { HUMAN, type GameSpec, type SiteRole, type SubstanceId, type View } from "@gen/spec";
import { Human } from "./human/human";
import { pourLab, type SiteKind } from "@gen/worldgen";
import { bareSpec } from "../../../sim/src/test-utils";
import { runLab, type LabRun } from "./sites/lab";

type Limit = NonNullable<GameSpec["signature"]>["limit"];

export function pourSpec(view: View, k: Pick<SiteKind, "substance" | "second">, use: "tap" | "hold" = "tap", strength = 3, limit: Limit = "free"): GameSpec {
  return bareSpec(view, (g) => {
    g.player.abilities = [];
    g.signature = {
      name: "The Jar", rule: "", lesson: "", power: "pour", substance: k.substance, use, limit, strength, price: "none", twists: [], finale: "mastery",
      ...(k.second ? { second: { power: "pour" as const, substance: k.second as SubstanceId, region: g.regions[0]!.id } } : {}),
    };
  });
}

const LIMITS: readonly Limit[] = ["free", "cooldown", "charges"];

export function playPourSite(view: View, k: SiteKind, seed: number, off = false, person = false): LabRun | null {
  const spec = pourSpec(view, k, seed % 4 === 3 ? "hold" : "tap", 1 + (seed % 5), LIMITS[seed % 3]);
  const role: SiteRole = k.roles.filter((r) => r !== "bonus")[seed % k.roles.filter((r) => r !== "bonus").length]!;
  const world = pourLab(spec, k, seed, role);
  return world && runLab(spec, world, { seed, off, seconds: off ? 40 : person ? 240 : 150, ...(person ? { human: new Human(HUMAN.average, seed) } : {}) });
}
