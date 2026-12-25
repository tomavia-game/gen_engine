import { POWERS, POWER_USES, signatureFits, type PowerId, type PowerUse, type Signature, type SubstanceId, type View } from "@gen/spec";

export interface PowerWords {
  name: string;
  rule: string;
  lesson: string;
  verb: string;
}

export const POWER_WORDS: { readonly [K in Exclude<PowerId, "pour">]: PowerWords } = {
  gravity_flip: { name: "Upside Down", rule: "Up and down change places until you turn them back.", lesson: "Loose things and enemies on foot fall with you.", verb: "turn the place over" },
  time_stop: { name: "Standstill", rule: "Everything stops except you.", lesson: "A shot that hangs in the air can be stood on.", verb: "stop everything" },
  recall: { name: "Second Chance", rule: "You go back to where you stood a few seconds ago, and what you did stays done.", lesson: "A plate you stepped on stays down for a moment after you go back.", verb: "go back" },
  world_swap: { name: "The Other Side", rule: "You step into the other version of this place, where the walls are not the same.", lesson: "An enemy on one side cannot touch you on the other.", verb: "step across" },
  size_shift: { name: "Small and Tall", rule: "You shrink to get through gaps, or grow back to full height.", lesson: "Full size holds down what a small body cannot.", verb: "change size" },
};

export const SUBSTANCE_WORDS: { readonly [K in SubstanceId]: PowerWords } = {
  fire: { name: "Fire", rule: "You throw fire. It spreads along wood, brush and oil.", lesson: "Fire melts ice, and water turns it to smoke.", verb: "throw fire" },
  water: { name: "Water", rule: "You throw water. It puts fires out and leaves a pool.", lesson: "A pool carries a charge.", verb: "throw water" },
  cold: { name: "Frost", rule: "You throw cold. Water turns to ice you can walk on.", lesson: "Whoever it touches slows down.", verb: "freeze water" },
  charge: { name: "Current", rule: "You throw a charge. It runs along metal and water.", lesson: "A charge that reaches a socket opens what it is wired to.", verb: "throw a charge" },
  smoke: { name: "Smoke", rule: "You throw smoke. Nobody can see you inside it.", lesson: "Smoke drifts and thins out, so keep moving.", verb: "throw smoke" },
  oil: { name: "Oil", rule: "You throw oil. It is slippery, and it burns.", lesson: "Oil floats, so water will not wash it away.", verb: "pour oil" },
};

export function powerWords(power: PowerId, substance?: SubstanceId): PowerWords {
  return power === "pour" ? SUBSTANCE_WORDS[substance ?? "fire"] : POWER_WORDS[power];
}

export function fittingUse(power: PowerId, wanted: string, view: View, substance?: SubstanceId): PowerUse | null {
  const all = Object.keys(POWER_USES) as PowerUse[];
  const order = [...all.filter((u) => u === wanted), "tap" as const, ...all];
  return order.find((use) => signatureFits({ power, use, ...(substance ? { substance } : {}) }, view)) ?? null;
}

export interface PowerPick {
  power: PowerId;
  substance?: SubstanceId;
}

export function otherPowers(s: Pick<Signature, "power" | "substance">, ready: { powers: readonly PowerId[]; substances: readonly SubstanceId[] }, view: View): PowerPick[] {
  const picks = ready.powers.flatMap((power): PowerPick[] => (power === "pour" ? ready.substances.map((substance) => ({ power, substance })) : [{ power }]));
  const near: Partial<Record<PowerId, PowerId[]>> = {
    gravity_flip: ["world_swap", "size_shift"], world_swap: ["gravity_flip", "time_stop"], time_stop: ["recall", "world_swap"], recall: ["time_stop", "size_shift"], size_shift: ["world_swap", "recall"],
  };
  const rank = (p: PowerPick) => (s.power === "pour" ? (p.power === "pour" ? 0 : 1) : p.power === "pour" ? 9 : (near[s.power]?.indexOf(p.power) ?? -1) + 1 || 5);
  return picks
    .filter((p) => !(p.power === s.power && (p.substance ?? "") === (s.substance ?? "")) && !!fittingUse(p.power, "tap", view, p.substance) && POWERS[p.power].enabled !== false)
    .sort((a, b) => rank(a) - rank(b));
}
