import { fittingUse, powerWords } from "@gen/design";
import { Signature, type PowerId, type SubstanceId, type View } from "@gen/spec";
import { hasPower, type Concept } from "../../idea/concept";
import type { IdeaParts } from "../../idea/parts";
import { clip, tier } from "../../util/text";
import type { Ctx } from "../logic";
import { late } from "./late";
import type { Fix, IdeaWorld } from "./types";

const substanceOf = (power: string, s: string): SubstanceId | undefined => (power === "pour" && s !== "none" ? (s as SubstanceId) : undefined);

export function signatureOf(c: Concept, parts: IdeaParts, w: IdeaWorld, ctx: Ctx, view: View, fix: Fix): Signature | undefined {
  if (!hasPower(c)) return undefined;
  const p = c.power;
  const power = p.id as PowerId;
  const substance = substanceOf(power, p.substance);
  const use = fittingUse(power, p.use, view, substance);
  if (!use) return void fix(`signature: ${power} does not fit the ${view} view; left out`);
  const words = powerWords(power, substance);
  const limits = late.limitsFor?.(power, use) ?? [p.limit];
  const limit = limits.includes(p.limit) ? p.limit : limits[0] ?? "free";
  const turns = late.twistsFor?.(power);
  const twists = (parts.twists ?? [])
    .map((t) => ({ region: ctx.t.region.resolve(t.region), twist: t.twist }))
    .filter((t, i, all) => t.region && (turns?.includes(t.twist) ?? true) && t.region !== w.start && all.findIndex((x) => x.region === t.region) === i)
    .slice(0, 3);
  const s = parts.second;
  const region = s ? ctx.t.region.resolve(s.region) : "";
  const other = s && s.power !== "none" && region && region !== w.start && (s.power !== power || (power === "pour" && s.substance !== substance)) ? (s.power as PowerId) : null;
  const second = other && fittingUse(other, "tap", view, substanceOf(other, s!.substance)) ? { power: other, ...(substanceOf(other, s!.substance) ? { substance: substanceOf(other, s!.substance)! } : {}), region } : undefined;
  let finale = p.finale;
  if (finale === "duel" && !w.bosses.length) {
    finale = "mastery";
    fix("signature: a duel needs an opponent and the game has none; the finale became mastery");
  }
  const r = Signature.safeParse({
    name: clip(p.name || words.name, 30), rule: clip(p.rule || words.rule, 140), lesson: clip(p.lesson || words.lesson, 120),
    power, ...(substance ? { substance } : {}), use, limit, strength: tier(p.strength), price: p.price, twists, finale, ...(second ? { second } : {}),
  });
  if (!r.success) return void fix(`signature: ${r.error.issues[0]?.path.join(".")} ${r.error.issues[0]?.message}; left out`);
  return r.data;
}
