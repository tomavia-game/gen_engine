import { Game } from "@gen/sim";
import { mechanicsOf } from "@gen/sim/mechanics/systems";
import {
  ACTIONS, CONDITIONS, POWERS, SHAPES, SUBSTANCES, TRIGGERS,
  type GameSpec, type PowerId, type ShapeId, type SubstanceId, type View,
} from "@gen/spec";

export interface ReadyVocab {
  powers: PowerId[];
  substances: SubstanceId[];
  shapes: ShapeId[];
  endings: boolean;
  scars: boolean;
  memory: boolean;
}

type Probe = Partial<Pick<GameSpec, "signature" | "shape" | "endings" | "scars" | "npcs">>;

const PROBE_SHAPES: Record<Exclude<ShapeId, "journey">, GameSpec["shape"]> = {
  heist: { kind: "heist", target: "prize", place: "a", out: "a", approaches: [{ id: "front", name: "Front", desc: "", item: "", via: "", do: [] }, { id: "back", name: "Back", desc: "", item: "", via: "", do: [] }], intel: [], trouble: { text: "", do: [] } },
  clock: { kind: "clock", mode: "once", span: 3, what: "", moments: [{ id: "one", at: 3, name: "", text: "", saved: "", do: [] }, { id: "two", at: 6, name: "", text: "", saved: "", do: [] }], keep: [] },
  case: { kind: "case", question: "", suspects: ["x", "y", "z"], culprit: "x", hearer: "x", need: 1, clues: [] },
  hold: { kind: "hold", heart: "h", region: "a", rounds: 3, calm: 3, material: "m", builds: [] },
};

function probe(view: View, over: Probe): GameSpec {
  return {
    version: 1, meta: { view, title: "", seed: 1 }, look: {}, start: "a", brief: { checklist: [] },
    player: { items: [], abilities: [] }, regions: [{ id: "a", beats: [], landmarks: [], connections: [], enemies: [] }], weapons: [], enemies: [], bosses: [], npcs: [], items: [],
    upgrades: [], objects: [], quests: [], dialogues: [], rules: [], behaviors: [], win: { kind: "quest", ref: "" }, lose: {}, text: {}, ...over,
  } as unknown as GameSpec;
}

function count(spec: GameSpec): number {
  try {
    return mechanicsOf(spec).length;
  } catch {
    return 0;
  }
}

const enabled = (e: { enabled?: boolean } | undefined) => !!e && e.enabled !== false;
const memo = new Map<View, ReadyVocab>();

export function builtVocab(view: View): ReadyVocab {
  const have = memo.get(view);
  if (have) return have;
  if (!Game) throw new Error("the simulation did not load");
  const bare = count(probe(view, {}));
  const works = (over: Probe) => count(probe(view, over)) > bare;
  const signature = (power: PowerId, substance?: SubstanceId) => ({ name: "", rule: "", lesson: "", power, ...(substance ? { substance } : {}), use: "tap" as const, limit: "free" as const, strength: 3, price: "none" as const, twists: [], finale: "mastery" as const });
  const named = namedVocab(view);
  const substances = named.substances.filter((s) => works({ signature: signature("pour", s) }));
  const out: ReadyVocab = {
    powers: named.powers.filter((p) => (p === "pour" ? substances.length > 0 : works({ signature: signature(p) }))),
    substances,
    shapes: named.shapes.filter((s) => s === "journey" || works({ shape: PROBE_SHAPES[s] })),
    endings: works({ endings: [{ id: "a", title: "", text: "", if: [{ test: "flag", ref: "x", op: "is", n: 0 }], tone: "dark" }, { id: "b", title: "", text: "", if: [], tone: "bright" }] as GameSpec["endings"] }),
    scars: named.scars && works({ scars: [{ id: "s", region: "a", kind: "burned", text: "" }] }),
    memory: named.memory && works({ npcs: [{ id: "n", region: "a", at: "", shop: [], memory: { minds: ["harm"], tells: [], leaves: false, gift: "", lines: [] } }] as unknown as GameSpec["npcs"] }),
  };
  memo.set(view, out);
  return out;
}

export function namedVocab(view: View): ReadyVocab {
  return {
    powers: (Object.keys(POWERS) as PowerId[]).filter((p) => enabled(POWERS[p]) && (!POWERS[p].views || POWERS[p].views!.includes(view))),
    substances: (Object.keys(SUBSTANCES) as SubstanceId[]).filter((s) => enabled(SUBSTANCES[s])),
    shapes: (Object.keys(SHAPES) as ShapeId[]).filter((s) => enabled(SHAPES[s])),
    endings: true,
    scars: enabled(ACTIONS.scar),
    memory: enabled(CONDITIONS.regard) || enabled(ACTIONS.regard) || enabled(TRIGGERS.regard_reached),
  };
}
