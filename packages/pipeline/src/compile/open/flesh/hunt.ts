/**
 * A hunt for the game's collectible counts that collectible (issue #128, Fog and Rye: "Find 3
 * hidden Silver Flasks around Fishtown" compiled to `discover secret`, which counts any stash, and
 * paid out on dollars and a bandage while the flask count stayed at 0).
 *
 * - A mission's `discover` stage of hidden things (ref "secret" or "") whose mission names the
 *   collectible (its name, singular or plural) counts the collectible only (ref "collectible"),
 *   and its line says so without a district: the finds lie all over the map.
 * - The collectible's own text states no total: how many the world hides is the world's
 *   (the HUD counts them), and a number the model guessed ("Find all 10") was wrong.
 */
import { plural, type GameSpec } from "@gen/spec";

type Fix = (m: string) => void;

const stem = (s: string) => s.toLowerCase().replace(/[^a-z ]+/g, " ").trim().replace(/s\b/g, "");

function nameTheHunt(spec: GameSpec, fix: Fix, fresh: boolean): void {
  const ex = spec.open!.explore!;
  for (const q of spec.quests) {
    if (!q.mission) continue;
    const words = ` ${stem(`${q.title} ${q.desc} ${q.stages.map((s) => s.text).join(" ")}`)} `;
    const item = spec.items.find((i) => i.kind === "collectible" && words.includes(` ${stem(i.name)} `));
    const hunts = q.stages.filter((s) => s.objective.type === "discover" && s.objective.ref === "secret");
    if (!item || !hunts.length) continue;
    if (fresh) {
      ex.collectible = item.id;
      ex.secrets = Math.max(1, ex.secrets);
      fix(`mission ${q.id}: it hunts ${item.name} and the world hid none; the world hides them now`);
      return;
    }
    for (const s of hunts) {
      if (!` ${stem(s.text)} `.includes(` ${stem(item.name)} `)) continue;
      s.text = s.objective.n > 1 ? `Find ${s.objective.n} hidden stashes` : "Find a hidden stash";
      fix(`mission ${q.id}: the world hides no ${item.name}; its line says hidden stashes`);
    }
  }
}

export function settleCollectibleHunts(spec: GameSpec, fix: Fix, fresh = false): void {
  const ex = spec.open?.explore;
  if (ex && !ex.collectible) nameTheHunt(spec, fix, fresh);
  const item = ex?.collectible ? spec.items.find((i) => i.id === ex.collectible) : undefined;
  if (!ex || !item || !(ex.secrets > 0)) return;
  const names = [stem(item.name), stem(plural(item.name))].filter(Boolean);
  const many = plural(item.name);
  for (const q of spec.quests) {
    if (!q.mission) continue;
    const words = stem(`${q.title} ${q.desc} ${q.stages.map((s) => s.text).join(" ")}`);
    if (!names.some((n) => ` ${words} `.includes(` ${n} `))) continue;
    q.stages.forEach((st, si) => {
      const o = st.objective;
      if (o.type !== "discover" || (o.ref !== "secret" && o.ref !== "")) return;
      o.ref = "collectible";
      st.text = `Find ${o.n > 1 ? `${o.n} ${many}` : `a ${item.name}`}`;
      fix(`mission ${q.id} stage ${si + 1}: it hunts ${item.name}; the stage counts that collectible, not any hidden find`);
    });
  }
  // The world's count is the count: a total written in the item's text goes.
  for (const it of spec.items) {
    if (it.kind !== "collectible") continue;
    const desc = it.desc.replace(/\b(find|collect|gather) all \d+ (hidden )?([a-z-]+s)\b/gi, "$1 all the $2$3").replace(/\ball \d+\b/gi, "them all").replace(/\b(\d+) (in all|in total)\b/gi, "$2");
    if (desc !== it.desc) (fix(`item ${it.id}: its text named a total the world need not have; "${desc}"`), (it.desc = desc));
  }
}
