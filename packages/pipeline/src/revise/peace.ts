import type { GameSpec } from "@gen/spec";
import { promisesPeace } from "@gen/verify";
import { usedEnemies } from "@gen/verify/structure";
import type { Sections } from "../stages/context";
import { slug } from "../util/text";

const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

export interface PeaceAnswer {
  names: string[];
  reason: string;
  line: string;
  suggestions: string[];
}

export function leftOutForPeace(before: GameSpec, sections: Pick<Sections, "skeleton">, after: GameSpec): PeaceAnswer | undefined {
  if (after.open || !promisesPeace(after)) return undefined;
  const used = usedEnemies(after);
  const names = sections.skeleton.enemies
    .filter((e) => {
      const same = (x: { id: string; name: string }) => x.id === slug(e.id || e.name) || x.name === e.name;
      return !before.enemies.some(same) && !after.enemies.some((x) => same(x) && used.has(x.id));
    })
    .map((e) => e.name);
  if (!names.length) return undefined;
  const why = `your game promises no fighting, and ${names.length > 1 ? "they" : "it"} could hurt the player`;
  return {
    names,
    reason: `We did not add the ${list(names)}: ${why}. Nothing was changed.`,
    line: `Not done: add the ${list(names)}: ${why}.`,
    suggestions: ["Ask for someone to talk to instead."],
  };
}
