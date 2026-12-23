import type { Knowledge } from "./knowledge";

const PREP = "(?:in|on|at|inside|from|around|near|within|across|outside)";
const PART = "(?:at the (?:top|bottom)(?: (?:left|right))? of|at the (?:left|right|west|east) end of|in the (?:north|south|east|west)(?:east|west)? of)";

interface Places {
  strip: RegExp | null;
  masks: string[];
}

const cache = new WeakMap<Knowledge, Places>();

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (name: string) => name.trim().replace(/^the\s+/i, "");

function placesOf(k: Knowledge): Places {
  let p = cache.get(k);
  if (p) return p;
  const names = new Set<string>();
  for (const r of k.regions.values()) names.add(bare(r.name));
  for (const l of k.landmarks.values()) names.add(bare(l.name));
  for (const a of Object.values(k.world.areas)) for (const poi of a.open?.pois ?? []) names.add(bare(poi.name));
  const list = [...names].filter((n) => n.length > 1).sort((a, b) => b.length - a.length);
  const lower = list.map((n) => n.toLowerCase());
  const others = [
    ...[...k.npcs.values()].map((n) => n.name), ...[...k.items.values()].map((i) => i.name), ...[...k.enemies.values()].map((e) => e.name),
    ...[...k.bosses.values()].map((b) => b.name), ...[...k.weapons.values()].map((w) => w.name),
  ];
  const masks = [...new Set(others)].filter((o) => {
    const t = o.toLowerCase();
    return lower.some((n) => t.includes(n) && t !== n && t !== `the ${n}`);
  }).sort((a, b) => b.length - a.length);
  const strip = list.length ? new RegExp(`\\s+(?:${PART}|${PREP})\\s+(?:the\\s+)?(?:${list.map(esc).join("|")})(?=[\\s.,:;)]|$)`, "gi") : null;
  cache.set(k, (p = { strip, masks }));
  return p;
}

export function briefLine(k: Knowledge, text: string): string {
  const full = text.trim().replace(/\s+/g, " ");
  if (!full) return "";
  const p = placesOf(k);
  let t = full;
  p.masks.forEach((m, i) => {
    t = t.split(m).join(`\u0001${i}\u0001`);
  });
  t = t.replace(/\s+(?:Take the [^.]*exit[^.]*|Its entrance is [^.]*|Leave [^.]*|Go back outside)\./g, "");
  if (p.strip) {
    let prev = "";
    while (prev !== t) {
      prev = t;
      t = t.replace(p.strip, "");
    }
  }
  t = t.split(/(?<=[.!?])\s+/)[0] ?? t;
  t = t.split(": ")[0] ?? t;
  t = t.replace(/\s+(?:before [^.]*? runs? out|within \d+ (?:seconds?|minutes?))(?=[.\s]|$)/g, "");
  t = t.replace(/\s*\(\d+ (?:of \d+|left)\)/g, "").replace(/\s+/g, " ").replace(/\s+([.,])/g, "$1").replace(/[.\s]+$/, "");
  p.masks.forEach((m, i) => {
    t = t.split(`\u0001${i}\u0001`).join(m);
  });
  return t.split(" ").length >= 2 ? t : full.replace(/\.$/, "");
}
