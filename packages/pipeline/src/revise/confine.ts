import type { GameSpec, RevisionArea } from "@gen/spec";

type Rec = Record<string, unknown>;
const isObj = (x: unknown): x is Rec => !!x && typeof x === "object" && !Array.isArray(x);

export interface DiffEntry {
  path: string;
  before: unknown;
  after: unknown;
}

export function diffById(a: unknown, b: unknown, p = ""): DiffEntry[] {
  if (JSON.stringify(a) === JSON.stringify(b)) return [];
  if (Array.isArray(a) && Array.isArray(b)) {
    const ids = (xs: unknown[]) => xs.every((x) => isObj(x) && typeof x.id === "string");
    if (a.length + b.length && ids(a) && ids(b)) {
      const out: DiffEntry[] = [];
      const bi = new Map((b as Rec[]).map((x) => [x.id as string, x]));
      const ai = new Map((a as Rec[]).map((x) => [x.id as string, x]));
      for (const x of a as Rec[]) out.push(...(bi.has(x.id as string) ? diffById(x, bi.get(x.id as string), `${p}{${x.id}}`) : [{ path: `${p}{${x.id}}`, before: x, after: undefined }]));
      for (const x of b as Rec[]) if (!ai.has(x.id as string)) out.push({ path: `${p}{${x.id}}`, before: undefined, after: x });
      return out;
    }
    if (a.length === b.length) return a.flatMap((x, i) => diffById(x, b[i], `${p}[${i}]`));
    return [{ path: p, before: a, after: b }];
  }
  if (isObj(a) && isObj(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((k) => diffById(a[k], b[k], p ? `${p}.${k}` : k));
  }
  return [{ path: p, before: a, after: b }];
}

const TEXT_LEAF = /\.(name|title|desc|text|intro|defeat|bark|tagline|synopsis|goal|role|personality|voice|wants|tone)$|\.(lines|intro|barks|hints)(\[\d+\])?(\.text)?$|^text\.|^(win|lose)\.text$/;
const LOOK_LEAF = /\.look(\.|$)|\.palette$|^look\.|\.lookTags$|\.tags$/;
const BALANCE_LEAF = /^meta\.difficulty$|^(bosses|enemies)\{[^}]+\}\.(toughness|power|aggression|speed)$|^bosses\{[^}]+\}\.phases\[\d+\]\.attacks\[\d+\]\.power$|^regions\{[^}]+\}\.difficulty$|^open\.clock\.(dayLength|nights)$|^open\.needs\.(hunger|warmth)$|^open\.wanted\.heat$|^open\.deathCost$/;
const ANY = /\.look\.(asset|hue|tint|scale)$|^look\.titleCard$|^brief(\.|$)|^meta\.seed$|^meta\.(mature|themes)$|^controls(\.|$)/;

const TABLE_AREA: [RegExp, RevisionArea][] = [
  [/^(enemies|bosses|behaviors|factions|creatures)(\{|\.|\[|$)/, "enemies"],
  [/^(items|weapons|upgrades|vehicles|blocks|recipes|progression)(\{|\.|\[|$)/, "items"],
  [/^npcs\{[^}]+\}\.shop/, "items"],
  [/^(quests|dialogues|rules|win|lose|npcs|jobs)(\{|\.|\[|$)/, "missions"],
  [/^regions\{[^}]+\}\.(enemies|waves)/, "enemies"],
  [/^(regions|objects|start|properties|open|peds)(\{|\.|\[|$)/, "places"],
  [/^player\./, "items"],
];

export function areasOfPath(path: string): RevisionArea[] | "any" {
  if (ANY.test(path)) return "any";
  const out = new Set<RevisionArea>();
  if (TEXT_LEAF.test(path) && !LOOK_LEAF.test(path)) out.add("text");
  if (LOOK_LEAF.test(path)) out.add("look");
  if (BALANCE_LEAF.test(path)) out.add("balance");
  for (const [re, a] of TABLE_AREA) if (re.test(path)) {
    out.add(a);
    break;
  }
  if (/^meta\.(title|tagline|synopsis)$/.test(path)) out.add("text");
  if (/^regions\{[^}]+\}\.difficulty$/.test(path)) out.add("enemies");
  if (/^regions\{[^}]+\}\.waves(\.|$)/.test(path)) out.add("places");
  if (/^regions\{[^}]+\}\.enemies(\[|\.|$)/.test(path)) out.add("places");
  return out.size ? [...out] : ["places"];
}

export function playsTheSame(before: GameSpec, after: GameSpec): boolean {
  return diffById(before, after).every((d) => {
    if (/^meta\.seed$|\.look\.scale$/.test(d.path)) return false;
    if (ANY.test(d.path)) return true;
    if (BALANCE_LEAF.test(d.path)) return false;
    const shown = TEXT_LEAF.test(d.path) || LOOK_LEAF.test(d.path) || /^meta\.(title|tagline|synopsis)$/.test(d.path);
    return shown && (typeof d.before === "string" || d.before === undefined) && (typeof d.after === "string" || d.after === undefined);
  });
}

function touched(before: GameSpec, after: GameSpec): { ids: Set<string>; names: string[] } {
  const ids = new Set<string>();
  const names: string[] = [];
  const tables = ["enemies", "bosses", "items", "weapons", "upgrades", "npcs", "regions", "objects", "quests", "dialogues", "vehicles", "factions", "creatures", "jobs", "properties", "blocks"] as const;
  for (const t of tables) {
    const a = ((before as unknown as Rec)[t] ?? []) as Rec[];
    const b = ((after as unknown as Rec)[t] ?? []) as Rec[];
    const name = (x: Rec) => (typeof x.name === "string" ? x.name : typeof x.title === "string" ? x.title : "");
    for (const x of a) {
      const y = b.find((z) => z.id === x.id);
      if (!y) (ids.add(x.id as string), name(x) && names.push(name(x)));
      else if (name(y) !== name(x)) names.push(name(x), name(y));
    }
    for (const y of b) if (!a.some((z) => z.id === y.id)) (ids.add(y.id as string), name(y) && names.push(name(y)));
  }
  if (before.player.name !== after.player.name) names.push(before.player.name, after.player.name);
  return { ids, names: names.filter((n) => n.trim().length >= 3) };
}

const strings = (x: unknown, out: string[] = []): string[] => {
  if (typeof x === "string") out.push(x);
  else if (Array.isArray(x)) x.forEach((y) => strings(y, out));
  else if (isObj(x)) Object.values(x).forEach((y) => strings(y, out));
  return out;
};

export interface Confinement {
  ok: boolean;
  outside: { path: string; areas: RevisionArea[] }[];
}

export function confineCheck(before: GameSpec, after: GameSpec, areas: readonly RevisionArea[]): Confinement {
  const allowed = new Set(areas);
  const t = touched(before, after);
  const lower = t.names.map((n) => n.replace(/^the\s+/i, "").toLowerCase());
  const outside: Confinement["outside"] = [];
  const diffs = diffById(before, after);
  const speakers = new Set<string>();
  for (const d of diffs) {
    const id = /^npcs\{([^}]+)\}/.exec(d.path)?.[1];
    const a = areasOfPath(d.path);
    if (id && a !== "any" && a.some((x) => allowed.has(x))) speakers.add(id);
  }
  for (const d of diffs) {
    const a = areasOfPath(d.path);
    if (a === "any" || a.some((x) => allowed.has(x))) continue;
    const head = /^[a-z]+\{([^}]+)\}/.exec(d.path)?.[1];
    const vals = [...strings(d.before), ...strings(d.after)];
    if ((head && t.ids.has(head)) || vals.some((v) => t.ids.has(v))) continue;
    const talk = /^dialogues\{([^}]+)\}/.exec(d.path)?.[1];
    if (talk && [...before.npcs, ...after.npcs].some((n) => n.dialogue === talk && (t.ids.has(n.id) || speakers.has(n.id)))) continue;
    if (vals.some((v) => lower.some((n) => v.toLowerCase().includes(n)))) continue;
    outside.push({ path: d.path, areas: a });
  }
  return { ok: !outside.length, outside };
}
