import { POWERS, POWER_PRICES, limitsFor, signatureFits, twistsFor, usesFor, type GameSpec, type Signature } from "@gen/spec";
import type { Ctx } from "./context";

const fights = (spec: GameSpec): boolean =>
  [spec.player.primary, spec.player.secondary].some((id) => spec.weapons.some((w) => w.id === id && w.kind !== "none" && w.kind !== "heal_pulse"));

const powerWorks = (s: Pick<Signature, "power" | "substance">, spec: GameSpec): boolean =>
  signatureFits({ power: s.power, use: usesFor(s.power)[0]!, ...(s.substance ? { substance: s.substance } : {}) }, spec.meta.view);

export function fixSignature(ctx: Ctx): void {
  const { spec } = ctx;
  const s = spec.signature;
  if (!s || !powerWorks(s, spec)) return;
  const swap = <K extends "use" | "limit" | "price" | "finale">(key: K, to: Signature[K], why: string) => {
    ctx.fixed("signature.misfit", `signature.${key}`, `The power ${s.power} cannot have ${key} ${String(s[key])}${why}; changed to ${String(to)}.`);
    s[key] = to;
  };
  if (!signatureFits({ ...s, limit: undefined }, spec.meta.view)) swap("use", usesFor(s.power)[0]!, " in this view");
  if (!limitsFor(s.power, s.use).includes(s.limit)) swap("limit", "free", ` when it is used by ${s.use}`);
  if (POWER_PRICES[s.price].enabled === false) swap("price", "none", "");
  if ((s.finale === "duel" || s.finale === "siege") && !fights(spec)) swap("finale", "mastery", ": the player has no weapon");
  const known = new Set(spec.regions.map((r) => r.id));
  if (s.second && (!known.has(s.second.region) || s.second.region === spec.start || (s.second.power === s.power && s.second.substance === s.substance)
    || !powerWorks(s.second, spec) || !signatureFits({ ...s.second, use: s.use, limit: s.limit }, spec.meta.view))) {
    ctx.fixed("signature.region", "signature.second", `The second power ${s.second.power} in ${s.second.region} cannot be given there; removed.`,
      "Name a region after the first one and a power that works in this view with the same use and limit.");
    delete s.second;
  }
  s.twists = s.twists.filter((t, i) => {
    const power = s.second && s.second.region === t.region ? s.second.power : s.power;
    if (known.has(t.region) && twistsFor(power).includes(t.twist)) return true;
    ctx.fixed("signature.region", `signature.twists[${i}]`, `The twist ${t.twist} in ${t.region} does not fit; removed.`, `${power} can have: ${twistsFor(power).join(", ")}.`);
    return false;
  });
}

export function checkSignature(ctx: Ctx): void {
  const { spec } = ctx;
  const s = spec.signature;
  if (!s) return;
  if (powerWorks(s, spec)) return;
  const views = POWERS[s.power].views?.join(", ");
  ctx.add("signature.misfit", "signature.power", s.power === "pour" && !s.substance
    ? "The power pour names no substance."
    : `The power ${s.power} does not work in the ${spec.meta.view} view${views ? ` (only: ${views})` : ""}.`,
  "Choose another power, or name the substance.");
}
