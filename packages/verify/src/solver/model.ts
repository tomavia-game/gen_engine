/**
 * The abstract world the progression search runs over.
 *
 * Built once per spec. Turns regions, beats, objects and NPCs into positions
 * along each region's ordered beats, gates into ids, and every way to obtain
 * an item, ability or flag into a source list used for explanations.
 *
 * Modelling assumptions (documented so the integrator can judge results):
 * - A region's beats are traversed in order. A `key_door` beat naming a gated
 *   door blocks the beats after it until the gate opens; a `boss` beat blocks
 *   until the region's boss is defeated; `combat_room`, `miniboss` and `waves`
 *   block when the player cannot deal damage. A key_door with no ref is a
 *   self-contained lock the generator keys by construction.
 * - Connections leave from the region's first `exit` beat (or its entry when
 *   it has none). Portals are connections at the portal's position.
 * - A door object whose gate equals the gate of a connection out of the same
 *   region is that connection's door: one gate, opened once.
 * - Once reached, a region can be revisited (generators build return paths).
 * - Key gates consume one key. Every other gate kind is a standing condition.
 * - Open worlds add tools, mining, crafting, missions, money, reputation and vehicles;
 *   their assumptions are listed in ../open/model.ts.
 */
import type { Action, Boss, GameSpec, Gate, Npc, Rule, WorldObject } from "@gen/spec";
import { buildIndex, type Index } from "../context";
import { forEachActionList } from "../view";
import { GIVING_OBJECTS, scatterRegions } from "../supply";
import { buildOpenModel, isDistrict, type OpenModel } from "../open/model";

export interface GateInfo {
  id: string;
  gate: Gate;
  region: string;
  pos: number;
  path: string;
  label: string;
}

export interface ConnInfo {
  from: string;
  to: string;
  pos: number;
  gateId?: string;
  path: string;
}

export type Blocker =
  | { idx: number; kind: "gate"; gateId: string }
  | { idx: number; kind: "boss"; boss: string }
  | { idx: number; kind: "fight"; beat: string };

export interface Placed<T> {
  value: T;
  index: number;
  region: string;
  pos: number;
}

export interface Treasure {
  key: string;
  region: string;
  pos: number;
  item: string;
  path: string;
}

/** Where an action list runs. */
export type ActionHome =
  | { type: "rule"; rule: number }
  | { type: "dialogue"; dialogue: string; node: string; choice?: number }
  /** `begin`: the stage's begin actions, which run when the stage starts rather than when it completes. */
  | { type: "quest"; quest: string; stage?: number; begin?: boolean };

export type Source =
  | { type: "start" }
  | { type: "treasure"; region: string; pos: number; path: string }
  | { type: "object"; object: string; path: string }
  | { type: "enemy_drop"; enemy: string; path: string }
  | { type: "boss_drop"; boss: string; chance: number; path: string }
  | { type: "shop"; npc: string; price: number; path: string }
  | { type: "action"; home: ActionHome; n: number; path: string }
  | { type: "item"; item: string; path: string }
  | { type: "behavior"; path: string }
  /** The generator scatters copies (secrets, default treasure, coin trails) in these regions: count unknown statically. */
  | { type: "scatter"; regions: string[] }
  /* Open world. */
  | { type: "recipe"; recipe: string; path: string }
  | { type: "block"; block: string; path: string }
  /** Money paid on completing a mission. */
  | { type: "reward"; quest: string; path: string };

export const INF = 1_000_000;
const NON_DAMAGING = new Set(["none", "heal_pulse"]);
// A portal is on the list for the stage that names it ("Use the Den Door Portal"); the way it opens is a connection of its own (below).
const INTERACTABLE = new Set(["switch", "pressure_plate", "torch", "altar", "pylon", "checkpoint", "campfire", "sign", "chest", "pickup", "breakable", "push_block", "door", "portal"]);

export interface Model {
  spec: GameSpec;
  ix: Index;
  conns: ConnInfo[];
  gates: Map<string, GateInfo>;
  /** Item id to the key gates that consume it. */
  keyGates: Map<string, string[]>;
  blockers: Map<string, Blocker[]>;
  beatCount: Map<string, number>;
  objects: Placed<WorldObject>[];
  objectGate: Map<string, string>;
  npcs: Placed<Npc>[];
  treasures: Treasure[];
  bossAt: Map<string, Placed<Boss>>;
  landmarkAt: Map<string, { region: string; pos: number }>;
  /** Objects some reveal action targets: hidden until revealed. */
  revealable: Set<string>;
  rules: Rule[];
  rulesOn: Map<string, number[]>;
  itemSources: Map<string, Source[]>;
  abilitySources: Map<string, Source[]>;
  flagSources: Map<string, { home: ActionHome | { type: "object"; object: string } | { type: "behavior" }; path: string }[]>;
  questStarters: Map<string, { home: ActionHome | { type: "next"; quest: string } | { type: "auto" } | { type: "mission"; quest: string }; path: string }[]>;
  damagingWeapons: Set<string>;
  startCanDamage: boolean;
  /** Item id to the regions where the generator may scatter copies. */
  scatter: Map<string, Set<string>>;
  interactable: (o: WorldObject) => boolean;
  /** Present on open-world games (see ../open/model.ts). */
  open?: OpenModel;
}

/** Map an action-list path (from forEachActionList) to where it runs. */
export function homeOf(path: string, spec: GameSpec): ActionHome {
  let m = /^rules\[(\d+)\]/.exec(path);
  if (m) return { type: "rule", rule: Number(m[1]) };
  m = /^dialogues\[(\d+)\]\.nodes\[(\d+)\](?:\.choices\[(\d+)\])?/.exec(path);
  if (m) {
    const d = spec.dialogues[Number(m[1])]!;
    return { type: "dialogue", dialogue: d.id, node: d.nodes[Number(m[2])]!.id, choice: m[3] === undefined ? undefined : Number(m[3]) };
  }
  m = /^quests\[(\d+)\](?:\.stages\[(\d+)\](\.begin)?)?/.exec(path);
  const q = spec.quests[Number(m![1])]!;
  const home: ActionHome = { type: "quest", quest: q.id, stage: m![2] === undefined ? undefined : Number(m![2]) };
  if (m![3]) home.begin = true;
  return home;
}

const gateLabel = (g: Gate) => (g.kind === "clear" ? "clear gate" : g.kind === "items" ? `items gate (${g.n} × ${g.ref})` : `${g.kind} gate (${g.ref})`);

export function buildModel(spec: GameSpec): Model {
  const ix = buildIndex(spec);
  const open = buildOpenModel(spec);
  const gates = new Map<string, GateInfo>();
  const conns: ConnInfo[] = [];
  const blockers = new Map<string, Blocker[]>();
  const beatCount = new Map<string, number>();
  const landmarkAt = new Map<string, { region: string; pos: number }>();
  const exitPos = new Map<string, number>();

  for (const r of spec.regions) {
    beatCount.set(r.id, r.beats.length);
    const exit = r.beats.findIndex((b) => b.beat === "exit");
    exitPos.set(r.id, exit < 0 ? 0 : exit);
    for (const l of r.landmarks) {
      const beat = r.beats.findIndex((b) => b.beat === "landmark" && b.ref === l.id);
      if (!landmarkAt.has(l.id)) landmarkAt.set(l.id, { region: r.id, pos: Math.max(0, beat) });
    }
  }

  spec.regions.forEach((r, ri) => r.connections.forEach((c, ci) => {
    const info: ConnInfo = { from: r.id, to: c.to, pos: exitPos.get(r.id)!, path: `regions[${ri}].connections[${ci}]` };
    if (c.gate) {
      const id = `c:${r.id}:${ci}`;
      gates.set(id, { id, gate: c.gate, region: r.id, pos: info.pos, path: `${info.path}.gate`, label: `${gateLabel(c.gate)} on ${r.id} → ${c.to}` });
      info.gateId = id;
    }
    conns.push(info);
  }));

  // Objects: position, and gate id (merged with a matching connection gate for doors).
  const objectPos = (o: WorldObject): number => {
    const r = ix.regions.get(o.region);
    if (!r) return 0;
    const door = r.beats.findIndex((b) => b.beat === "key_door" && b.ref === o.id);
    if (door >= 0) return door;
    if (o.at) {
      const l = landmarkAt.get(o.at);
      if (l && l.region === o.region) return l.pos;
    }
    return 0;
  };
  const objects: Placed<WorldObject>[] = [];
  const objectGate = new Map<string, string>();
  spec.objects.forEach((o, oi) => {
    const pos = objectPos(o);
    objects.push({ value: o, index: oi, region: o.region, pos });
    if (!o.gate) return;
    if (o.type === "door") {
      const match = conns.find((c) => c.from === o.region && c.gateId && sameGate(gates.get(c.gateId)!.gate, o.gate!));
      if (match) {
        objectGate.set(o.id, match.gateId!);
        const g = gates.get(match.gateId!)!;
        g.pos = Math.min(g.pos, pos);
        g.label += ` (door ${o.id})`;
        return;
      }
    }
    const id = `o:${o.id}`;
    gates.set(id, { id, gate: o.gate, region: o.region, pos, path: `objects[${oi}].gate`, label: `${gateLabel(o.gate)} on ${o.type} ${o.id}` });
    objectGate.set(o.id, id);
  });
  for (const p of objects) {
    if (p.value.type === "portal" && p.value.text) {
      conns.push({ from: p.region, to: p.value.text, pos: p.pos, gateId: objectGate.get(p.value.id), path: `objects[${p.index}]` });
    }
  }

  spec.regions.forEach((r) => {
    const list: Blocker[] = [];
    // A district of an open world has no order: nothing in it waits behind a beat.
    if (open && isDistrict(r)) { blockers.set(r.id, list); return; }
    r.beats.forEach((b, i) => {
      if (b.beat === "key_door" && b.ref) {
        const gid = objectGate.get(b.ref);
        if (gid) list.push({ idx: i, kind: "gate", gateId: gid });
      } else if (b.beat === "boss" && r.boss && ix.bosses.has(r.boss)) {
        list.push({ idx: i, kind: "boss", boss: r.boss });
      } else if (b.beat === "combat_room" || b.beat === "miniboss" || b.beat === "waves") {
        list.push({ idx: i, kind: "fight", beat: b.beat });
      }
    });
    blockers.set(r.id, list);
  });

  const keyGates = new Map<string, string[]>();
  for (const g of gates.values()) {
    if (g.gate.kind === "key") keyGates.set(g.gate.ref, [...(keyGates.get(g.gate.ref) ?? []), g.id]);
  }

  const npcs: Placed<Npc>[] = spec.npcs.map((n, i) => {
    const r = ix.regions.get(n.region);
    let pos = 0;
    if (r) {
      const beat = r.beats.findIndex((b) => (b.beat === "npc" || b.beat === "shop") && b.ref === n.id);
      if (beat >= 0) pos = beat;
      else if (n.at && landmarkAt.get(n.at)?.region === n.region) pos = landmarkAt.get(n.at)!.pos;
    }
    return { value: n, index: i, region: n.region, pos };
  });

  const treasures: Treasure[] = [];
  spec.regions.forEach((r, ri) => r.beats.forEach((b, bi) => {
    // Only treasure beats honour their ref; a secret beat's ref is ignored by the generators (see supply.ts).
    if (b.beat === "treasure" && b.ref && ix.items.has(b.ref)) {
      treasures.push({ key: `t:${r.id}:${bi}`, region: r.id, pos: bi, item: b.ref, path: `regions[${ri}].beats[${bi}]` });
    }
  }));

  const bossAt = new Map<string, Placed<Boss>>();
  spec.regions.forEach((r) => {
    const b = r.boss ? ix.bosses.get(r.boss) : undefined;
    if (!b || bossAt.has(b.id)) return;
    const beat = r.beats.findIndex((x) => x.beat === "boss");
    bossAt.set(b.id, { value: b, index: spec.bosses.indexOf(b), region: r.id, pos: Math.max(0, beat) });
  });

  const rulesOn = new Map<string, number[]>();
  spec.rules.forEach((r, i) => rulesOn.set(r.on, [...(rulesOn.get(r.on) ?? []), i]));

  // Sources of items, abilities, flags; quest starters.
  const itemSources = new Map<string, Source[]>();
  const addItem = (item: string, s: Source) => itemSources.set(item, [...(itemSources.get(item) ?? []), s]);
  const abilitySources = new Map<string, Source[]>();
  const addAbility = (a: string, s: Source) => abilitySources.set(a, [...(abilitySources.get(a) ?? []), s]);
  const flagSources: Model["flagSources"] = new Map();
  const addFlag = (f: string, s: Model["flagSources"] extends Map<string, (infer U)[]> ? U : never) =>
    flagSources.set(f, [...(flagSources.get(f) ?? []), s]);
  const questStarters: Model["questStarters"] = new Map();
  const addStarter = (q: string, s: Model["questStarters"] extends Map<string, (infer U)[]> ? U : never) =>
    questStarters.set(q, [...(questStarters.get(q) ?? []), s]);
  const revealable = new Set<string>();
  const scatter = scatterRegions(spec);

  spec.player.items.forEach((it) => addItem(it.item, { type: "start" }));
  for (const [item, regions] of scatter) addItem(item, { type: "scatter", regions: [...regions] });
  for (const t of treasures) addItem(t.item, { type: "treasure", region: t.region, pos: t.pos, path: t.path });
  spec.objects.forEach((o, oi) => {
    if (o.item && ix.items.has(o.item) && GIVING_OBJECTS.has(o.type)) addItem(o.item, { type: "object", object: o.id, path: `objects[${oi}].item` });
    if (o.flag) addFlag(o.flag, { home: { type: "object", object: o.id }, path: `objects[${oi}].flag` });
  });
  spec.enemies.forEach((e, ei) => e.drops.forEach((d, di) => { if (d.chance > 0) addItem(d.item, { type: "enemy_drop", enemy: e.id, path: `enemies[${ei}].drops[${di}]` }); }));
  spec.bosses.forEach((b, bi) => b.drops.forEach((d, di) => { if (d.chance > 0) addItem(d.item, { type: "boss_drop", boss: b.id, chance: d.chance, path: `bosses[${bi}].drops[${di}]` }); }));
  spec.npcs.forEach((n, ni) => n.shop.forEach((s, si) => addItem(s.item, { type: "shop", npc: n.id, price: s.price, path: `npcs[${ni}].shop[${si}]` })));
  forEachActionList(spec, (arr, path) => (arr as Action[]).forEach((a, i) => {
    const p = `${path}[${i}]`;
    if (a.do === "give_item" || a.do === "spawn_item") addItem(a.ref, { type: "action", home: homeOf(path, spec), n: Math.max(1, a.n), path: p });
    if (a.do === "grant_ability") addAbility(a.ref, { type: "action", home: homeOf(path, spec), n: 1, path: p });
    if (a.do === "set_flag") addFlag(a.ref, { home: homeOf(path, spec), path: p });
    if (a.do === "start_quest") addStarter(a.ref, { home: homeOf(path, spec), path: p });
    if (a.do === "reveal") revealable.add(a.ref);
  }));
  spec.behaviors.forEach((b, bi) => b.states.forEach((s, si) => [...s.enter, ...s.tick].forEach((st) => {
    if (st.do === "give_item" && st.ref) addItem(st.ref, { type: "behavior", path: `behaviors[${bi}].states[${si}]` });
    if (st.do === "set_flag" && st.ref) addFlag(st.ref, { home: { type: "behavior" }, path: `behaviors[${bi}].states[${si}]` });
  })));
  spec.items.forEach((it, ii) => { if (it.kind === "ability" && it.ref) addAbility(it.ref, { type: "item", item: it.id, path: `items[${ii}]` }); });
  spec.player.abilities.forEach((a) => addAbility(a, { type: "start" }));
  spec.quests.forEach((q, qi) => {
    if (q.auto) addStarter(q.id, { home: { type: "auto" }, path: `quests[${qi}].auto` });
    if (q.next) addStarter(q.next, { home: { type: "next", quest: q.id }, path: `quests[${qi}].next` });
  });
  if (open) {
    for (const mi of open.missions.values()) {
      addStarter(mi.quest, { home: { type: "mission", quest: mi.quest }, path: `quests[${mi.index}].mission` });
      if (open.currency && mi.mission.reward > 0) addItem(open.currency, { type: "reward", quest: mi.quest, path: `quests[${mi.index}].mission.reward` });
    }
    spec.recipes?.forEach((r, ri) => addItem(r.item, { type: "recipe", recipe: r.id, path: `recipes[${ri}]` }));
    for (const mine of open.mines) for (const d of mine.drops) addItem(d.item, { type: "block", block: mine.block, path: `blocks[${mine.index}]` });
    // What a side job hands the player to carry (a courier's parcel), in the districts it runs in, as often as
    // the job is taken. (Exploration finds are scatter, supply.ts; animals' drops and a herd's produce are mines, wild.ts.)
    const districts = spec.regions.filter(isDistrict).map((r) => r.id);
    for (const j of spec.jobs ?? []) {
      if (j.item && ix.items.has(j.item)) addItem(j.item, { type: "scatter", regions: j.regions?.length ? j.regions : districts });
    }
  }

  const damagingWeapons = new Set(spec.weapons.filter((w) => !NON_DAMAGING.has(w.kind)).map((w) => w.id));
  const p = spec.player;
  const startCanDamage = [p.primary, p.secondary, p.special].some((w) => damagingWeapons.has(w))
    || (spec.meta.view === "side" && p.abilities.some((a) => a === "stomp" || a === "ground_pound"));

  return {
    spec, ix, conns, gates, keyGates, blockers, beatCount, objects, objectGate, npcs, treasures, bossAt, landmarkAt,
    revealable, rules: spec.rules, rulesOn, itemSources, abilitySources, flagSources, questStarters,
    damagingWeapons, startCanDamage, scatter,
    interactable: (o) => INTERACTABLE.has(o.type),
    open,
  };
}

const sameGate = (a: Gate, b: Gate) => a.kind === b.kind && a.ref === b.ref;
