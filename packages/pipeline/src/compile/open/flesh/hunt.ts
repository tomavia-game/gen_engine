import { plural, type GameSpec } from "@gen/spec";

type Fix = (m: string) => void;

const stem = (s: string) => s.toLowerCase().replace(/[^a-z ]+/g, " ").trim().replace(/s\b/g, "");

export function settleCollectibleHunts(spec: GameSpec, fix: Fix): void {
  const ex = spec.open?.explore;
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
  for (const it of spec.items) {
    if (it.kind !== "collectible") continue;
    const desc = it.desc.replace(/\b(find|collect|gather) all \d+ (hidden )?([a-z-]+s)\b/gi, "$1 all the $2$3").replace(/\ball \d+\b/gi, "them all").replace(/\b(\d+) (in all|in total)\b/gi, "$2");
    if (desc !== it.desc) (fix(`item ${it.id}: its text named a total the world need not have; "${desc}"`), (it.desc = desc));
  }
}
