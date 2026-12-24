import { QUEST_STAGES_MAX, type GameSpec } from "@gen/spec";
import { madeItems, promisesMaking, staticSupply } from "@gen/verify";
import { forEachActionList } from "@gen/verify/view";
import { makingOf, pastOf, type MakeVerb } from "../stages/making";
import { stepPhrase } from "../text/templates";
import { clip, slug, titleCase, uniq, uniqueSlug } from "../util/text";

type Quest = GameSpec["quests"][number];
type Stage = Quest["stages"][number];
type Objective = Stage["objective"];

export const MAKE_STATION = "make_station";

const KITCHEN = { names: ["Cooking Stove", "Cooking Fire"], tags: "steaming iron pot over a small cooking fire, warm red glow" };
const STATIONS: Record<MakeVerb, { names: string[]; tags: string }> = {
  cook: KITCHEN,
  make: { names: ["Kitchen Counter", "Worktable"], tags: "wooden kitchen counter with bowls, jars and a steaming pot" },
  bake: { names: ["Baking Oven", "Baking Table"], tags: "small brick baking oven, glowing opening, wooden shelf" },
  brew: { names: ["Brewing Pot", "Brewing Fire"], tags: "round black brewing pot over a small fire, rising steam" },
  mix: { names: ["Mixing Table", "Worktable"], tags: "wooden table with glass bottles, jars and a mixing bowl" },
  craft: { names: ["Workbench", "Worktable"], tags: "sturdy wooden workbench with hand tools and wood shavings" },
  forge: { names: ["Anvil", "Forge Fire"], tags: "iron anvil on a wooden block, hammer, glowing embers" },
};
const PLACE = /\b(?:stall|kitchen|stove|oven|hearth|caf[eé]|restaurant|diner|bakery|tavern|inn|galley|brewery|counter|forge|smithy|anvil|workshop|workbench|garage|lab|laboratory|cottage|hut|home|house|camp)\b/i;
const CLASSES = /^(?:tool|weapon|armou?r|gear|toy|medicine)$/;
const INGREDIENT_KINDS = new Set(["quest", "collectible"]);

const last = (s: string) => s.toLowerCase().split(/\s+/).pop()!;
const list = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);

function required(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  const conds = [...spec.rules.flatMap((r) => r.if), ...spec.dialogues.flatMap((d) => [...d.starts.flatMap((s) => s.if), ...d.nodes.flatMap((n) => n.choices.flatMap((c) => c.if))])];
  for (const c of conds) if (c.test === "has_item") out.add(c.ref);
  for (const x of [...spec.regions.flatMap((r) => r.connections), ...spec.objects]) if (x.gate?.kind === "items" || x.gate?.kind === "key") out.add(x.gate.ref);
  for (const o of spec.objects) if (o.type === "altar" && o.item) out.add(o.item);
  return out;
}

function setStages(spec: GameSpec, q: Quest, next: Stage[]): void {
  const at = new Map(q.stages.map((s, i) => [i + 1, next.indexOf(s) + 1]));
  for (const r of spec.rules) {
    if (r.on !== "quest_stage" || r.ref !== q.id || r.n < 1) continue;
    for (let n = r.n; n >= 1; n--) if (at.get(n)) { r.n = at.get(n)!; break; }
  }
  q.stages = next;
}

function loseSources(spec: GameSpec, item: string): void {
  spec.player.items = spec.player.items.filter((x) => x.item !== item);
  for (const r of spec.regions) r.beats = r.beats.filter((b) => !((b.beat === "treasure" || b.beat === "secret") && b.ref === item));
  spec.objects = spec.objects.filter((o) => !(o.item === item && ["chest", "pickup", "breakable"].includes(o.type)));
  for (const n of spec.npcs) n.shop = n.shop.filter((s) => s.item !== item);
  for (const e of [...spec.enemies, ...spec.bosses]) e.drops = e.drops.filter((d) => d.item !== item) as typeof e.drops;
  forEachActionList(spec, (acts) => {
    const list = acts as { do: string; ref: string }[];
    for (let i = list.length - 1; i >= 0; i--) if ((list[i]!.do === "give_item" || list[i]!.do === "spawn_item") && list[i]!.ref === item) list.splice(i, 1);
  });
}

function walk(spec: GameSpec, from: string): Set<string> {
  const seen = new Set([from]);
  for (const id of seen) for (const c of spec.regions.find((r) => r.id === id)?.connections ?? []) seen.add(c.to);
  return seen;
}

function stationSpot(spec: GameSpec, thing: string, from: string, to: { region: string; at: string }): { region: string; at: string } {
  const words = thing.split(" ");
  let best: { region: string; at: string; score: number } | null = null;
  const near = walk(spec, from);
  for (const r of spec.regions) {
    if (!near.has(r.id) || !walk(spec, r.id).has(to.region)) continue;
    for (const l of r.landmarks) {
      const name = l.name.toLowerCase();
      if (!PLACE.test(name)) continue;
      const score = 2 + (words.some((w) => new RegExp(`\\b${w.replace(/[^a-z]/g, "")}\\b`).test(name)) ? 2 : 0) + (r.id === spec.start ? 1 : 0);
      if (!best || score > best.score) best = { region: r.id, at: l.id, score };
    }
  }
  if (best) return { region: best.region, at: best.at };
  const home = spec.regions.find((r) => r.id === spec.start);
  if (home?.landmarks[0] && near.has(home.id) && walk(spec, home.id).has(to.region)) return { region: home.id, at: home.landmarks[0].id };
  return to;
}

export function settleMaking(spec: GameSpec, fix: (msg: string) => void): void {
  const promise = promisesMaking(spec);
  const m = promise && makingOf(promise.ref);
  if (spec.open || !m || madeItems(spec).length) return;
  const skip = (why: string) => fix(`making: ${m.verb} ${m.thing} not added: ${why}`);
  const q = (spec.win.kind === "quest" ? spec.quests.find((x) => x.id === spec.win.ref) : undefined) ?? spec.quests.find((x) => x.main);
  if (!q) return skip("no main quest");
  const itemOf = (id: string) => spec.items.find((i) => i.id === id);
  const head = last(m.thing);
  const people = (id: string) => spec.npcs.find((n) => n.id === id);
  const kept = required(spec);
  const isDish = (id: string) => !kept.has(id) && INGREDIENT_KINDS.has(itemOf(id)?.kind ?? "") && m.thing.split(" ").includes(last(itemOf(id)!.name));
  const handedDish = q.stages.findLast((s) => s.objective.type === "deliver" && people(s.objective.to) && isDish(s.objective.ref));
  const finds = new Map<string, Stage>();
  for (const s of q.stages) {
    const o = s.objective;
    if (s === handedDish) break;
    if (o.type === "collect" && o.ref !== handedDish?.objective.ref && INGREDIENT_KINDS.has(itemOf(o.ref)?.kind ?? "") && !kept.has(o.ref)) finds.set(o.ref, s);
  }
  const wantedLater = (id: string) => q.stages.some((s) => s.objective.type === "deliver" && s.objective.ref === id);
  const handedTo = new Map<string, Stage[]>();
  for (const s of q.stages) if (s.objective.type === "deliver" && s !== handedDish && people(s.objective.to)) handedTo.set(s.objective.to, [...(handedTo.get(s.objective.to) ?? []), s]);
  const cook = [...handedTo].find(([, stages]) => new Set(stages.map((s) => s.objective.ref)).size >= 2);
  const parts = [...finds.keys()].filter((id) => !wantedLater(id)).slice(0, 4);
  if (parts.length < 2 && !cook) return skip("the main quest finds fewer than two ingredients");
  const byHand = parts.length < 2;
  const doneAt = byHand ? q.stages.indexOf(cook![1].at(-1)!) : Math.max(...parts.map((id) => q.stages.indexOf(finds.get(id)!)));
  const maker = byHand ? cook![0] : "";

  const after = q.stages.slice(doneAt + 1);
  const talk = after.findLast((s) => s.objective.type === "talk" && s.objective.ref !== maker && !!people(s.objective.ref));
  const end = q.stages[q.stages.length - 1]!;
  const giver = q.stages.find((s) => s.objective.type === "talk" && s.objective.ref !== maker)?.objective.ref ?? "";
  const reached = end.objective.type === "reach" ? spec.npcs.find((n) => n.at === end.objective.ref || n.region === end.objective.ref)?.id ?? "" : "";
  const dishAt = handedDish && after.includes(handedDish) ? handedDish : undefined;
  const to = dishAt?.objective.to || talk?.objective.ref || (reached !== maker ? reached : "") || (["collect", "deliver"].includes(end.objective.type) ? giver : "");
  const who = people(to);
  if (!who) return skip("nobody to hand it to");
  const extra = (byHand ? 0 : parts.length) + (dishAt || talk ? 0 : 1);
  if (q.stages.length + extra > QUEST_STAGES_MAX) return skip("the main quest has no room for the steps");

  const lone = !m.thing.includes(" ");
  const clash = lone && (CLASSES.test(head) || (byHand ? cook![1].map((s) => s.objective.ref) : parts).some((id) => last(itemOf(id)?.name ?? "") === head));
  const itemIds = new Set(spec.items.map((i) => i.id));
  const own = dishAt ? itemOf(dishAt.objective.ref) : spec.items.find((i) => isDish(i.id) && !parts.includes(i.id) && !q.stages.some((s) => s.objective.ref === i.id));
  const name = own?.name ?? clip(titleCase(clash ? `${pastOf(m.verb)} ${m.thing}` : m.thing), 40);
  const dish = own?.id ?? uniqueSlug(slug(name), itemIds);
  const used = byHand ? uniq(cook![1].map((s) => s.objective.ref)) : parts;
  const names = used.map((id) => itemOf(id)!.name);
  if (own) loseSources(spec, own.id);

  let next = own ? q.stages.filter((s) => !(s.objective.type === "collect" && s.objective.ref === own.id)) : [...q.stages];
  const ready = { do: "give_item" as const, ref: dish, n: 1, at: "", text: "" };
  const say = { do: "toast" as const, ref: "", n: 0, at: "", text: clip(`You ${pastOf(m.verb)} the ${name}. Bring it to ${who.name}.`, 90) };
  let stationName = people(maker)?.name ?? "";
  if (byHand) {
    const at = cook![1].at(-1)!;
    at.then = [...at.then.slice(0, 4), ready, say];
  } else {
    const lastFind = finds.get(parts.at(-1)!)!.objective.ref;
    const spots = [...spec.regions.filter((r) => r.beats.some((b) => b.ref === lastFind)).map((r) => r.id), ...spec.objects.filter((o) => o.item === lastFind).map((o) => o.region)];
    const spot = stationSpot(spec, m.thing, spots[0] ?? spec.start, { region: who.region, at: who.at });
    const { names: options, tags } = STATIONS[m.verb];
    const taken = [...spec.items, ...spec.objects, ...spec.regions.flatMap((r) => r.landmarks)].map((x) => last(x.name));
    stationName = options.find((n) => !taken.includes(last(n))) ?? options[0]!;
    const id = spec.objects.some((o) => o.id === MAKE_STATION) ? uniqueSlug(MAKE_STATION, new Set(spec.objects.map((o) => o.id))) : MAKE_STATION;
    spec.objects.push({ id, type: "altar", name: stationName, look: { tags }, region: spot.region, at: spot.at, item: "", flag: "", text: "", hidden: false });
    const steps = parts.map((ref): Stage => {
      const others = spec.quests.filter((x) => x !== q && x.stages.some((s) => ["collect", "deliver"].includes(s.objective.type) && s.objective.ref === ref));
      const n = others.length ? 1 : finds.get(ref)!.objective.n;
      if (others.length && !staticSupply(spec, ref).renewable) addCopy(spec, ref, fix);
      return { text: "", objective: { type: "deliver", ref, to: id, n } as Objective, then: [] };
    });
    steps.at(-1)!.then = [ready, say];
    next.splice(next.indexOf(q.stages[doneAt]!) + 1, 0, ...steps);
    for (const s of steps) s.text = clip(stepPhrase(spec, s.objective).replace(` to ${stationName}`, ` to the ${stationName}`), 80);
  }
  if (!own) spec.items.push({ id: dish, name, kind: "quest", look: { tags: clip(`${name.toLowerCase()} made of ${list(names.map((x) => x.toLowerCase()))}, freshly ${pastOf(m.verb)}`, 160) }, desc: "", ref: "", n: 0 });
  const item = itemOf(dish)!;
  item.kind = "quest";
  item.desc = clip(`Bring it to ${who.name}. ${pastOf(m.verb).replace(/^./, (c) => c.toUpperCase())} from ${list(names)}.`, 140);
  const give = { type: "deliver", ref: dish, to: who.id, n: 1 } as Objective;
  if (!dishAt && talk) talk.objective = give;
  else if (!dishAt) next = [...next, { text: "", objective: give, then: [] }];
  const handing = next.findLast((s) => s.objective.type === "deliver" && s.objective.ref === dish)!;
  handing.text = clip(stepPhrase(spec, handing.objective), 80);
  setStages(spec, q, next);
  fix(`making: quest ${q.id} now takes ${used.join(", ")} at ${stationName}, gives ${dish} and has it brought to ${who.id}`);
}

function addCopy(spec: GameSpec, item: string, fix: (msg: string) => void): void {
  const region = spec.regions.find((r) => r.beats.some((b) => b.beat === "treasure" && b.ref === item)) ?? spec.regions.find((r) => r.id === spec.objects.find((o) => o.item === item)?.region) ?? spec.regions.find((r) => r.id === spec.start)!;
  const at = region.beats.findIndex((b) => b.beat === "boss" || b.beat === "exit");
  region.beats.splice(at >= 0 ? at : region.beats.length, 0, { beat: "treasure", ref: item });
  fix(`making: one more ${item} placed in ${region.id}; another quest asks for it too`);
}
