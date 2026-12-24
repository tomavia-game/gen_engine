/**
 * Which beat hosts which landmark, NPC and spec object, for any layout.
 *
 * Rules, in order: a `landmark` beat hosts its landmark; an `npc`/`shop` beat
 * hosts its NPC (and that NPC's landmark when it has no beat of its own); a
 * `key_door` beat hosts the door object it names; spec objects go to their
 * `at` landmark's host. Whatever is left gets an extra spot: unplaced NPCs and
 * landmarks a calm spot of their own, gated door objects a gate before the
 * exit, other objects a spot near the middle of the region.
 */
import { slot, type GameSpec, type Npc, type Spawn, type WorldObject } from "@gen/spec";
import type { AreaBuilder, SpawnProps } from "./canvas";
import type { Content } from "./content";
import { fightBeat, fightPlaces, hostsFights, type FightPlace } from "./fight";
import { peopleAt } from "./top/people";

export interface HostSet {
  landmarks: string[];
  npcs: string[];
  objects: string[];
}

export interface Extra {
  kind: "landmark" | "npc" | "door" | "objects";
  fight?: number;
  /** Insert before this beat index (beats.length = before the exit / at the end). */
  before: number;
  hosts: HostSet;
  /** For "door": the spec object id. */
  ref?: string;
}

export interface HostPlan {
  byBeat: HostSet[];
  extras: Extra[];
  /** Door objects placed by key_door beats (object id per beat index). */
  doorOfBeat: Map<number, WorldObject>;
}

const empty = (): HostSet => ({ landmarks: [], npcs: [], objects: [] });

export function planHosts(spec: GameSpec, content: Content, view: "side" | "top"): HostPlan {
  const region = content.region;
  const beats = region.beats;
  const byBeat = beats.map(empty);
  const extras: Extra[] = [];
  const doorOfBeat = new Map<number, WorldObject>();
  const lmHost = new Map<string, number>();
  const placedNpc = new Set<string>();
  const placedObj = new Set<string>();
  const landmarkIds = new Set(region.landmarks.map((l) => l.id));
  const exitIdx = Math.max(0, beats.findIndex((b) => b.beat === "exit" || b.beat === "boss"));
  const endIdx = exitIdx > 0 ? exitIdx : beats.length;

  beats.forEach((b, i) => {
    if (b.beat === "landmark") {
      const id = b.ref && !lmHost.has(b.ref) ? b.ref : region.landmarks.find((l) => !lmHost.has(l.id) && !beats.some((x) => x.ref === l.id))?.id;
      if (id) { byBeat[i]!.landmarks.push(id); lmHost.set(id, i); }
    }
  });
  beats.forEach((b, i) => {
    if (b.beat === "npc" || b.beat === "shop") {
      const n = content.npcForBeat(b, placedNpc);
      if (n && !placedNpc.has(n.id)) {
        byBeat[i]!.npcs.push(n.id);
        placedNpc.add(n.id);
        if (n.at && landmarkIds.has(n.at) && !lmHost.has(n.at)) { byBeat[i]!.landmarks.push(n.at); lmHost.set(n.at, i); }
      }
    }
    if (b.beat === "key_door" && b.ref) {
      const o = spec.objects.find((x) => x.id === b.ref);
      if (o && !placedObj.has(o.id)) {
        doorOfBeat.set(i, o);
        placedObj.add(o.id);
        if (o.at && landmarkIds.has(o.at) && !lmHost.has(o.at)) { byBeat[i]!.landmarks.push(o.at); lmHost.set(o.at, i); }
      }
    }
  });

  const places = hostsFights(spec) ? fightPlaces(spec, region) : [];
  const inFight = new Set(places.map((p) => p.id));
  placeInFight(places, content, byBeat, lmHost, extras, placedObj);
  if (view === "top" && peopleAt(spec)) standAtLandmarks(spec, content, byBeat, lmHost, inFight);

  for (const o of content.objectsHere()) {
    if (placedObj.has(o.id)) continue;
    const isGateDoor = o.type === "door" && !!o.gate;
    if (isGateDoor) {
      // A gated door has to block the way: it gets its own gate, at its landmark if possible.
      const at = o.at && lmHost.has(o.at) ? lmHost.get(o.at)! + 1 : endIdx;
      const hosts = empty();
      if (o.at && landmarkIds.has(o.at) && !lmHost.has(o.at)) { hosts.landmarks.push(o.at); lmHost.set(o.at, -1); }
      extras.push({ kind: "door", before: Math.min(at, endIdx), hosts, ref: o.id });
      placedObj.add(o.id);
      continue;
    }
    if (o.at && lmHost.has(o.at) && lmHost.get(o.at)! >= 0) {
      byBeat[lmHost.get(o.at)!]!.objects.push(o.id);
      placedObj.add(o.id);
    }
  }

  // NPCs without a beat go to their landmark, or get a spot of their own.
  for (const n of content.npcsHere()) {
    if (placedNpc.has(n.id)) continue;
    placedNpc.add(n.id);
    if (n.at && !inFight.has(n.at) && lmHost.has(n.at) && lmHost.get(n.at)! >= 0) { byBeat[lmHost.get(n.at)!]!.npcs.push(n.id); continue; }
    const hosts = empty();
    hosts.npcs.push(n.id);
    if (n.at && landmarkIds.has(n.at) && !lmHost.has(n.at)) { hosts.landmarks.push(n.at); lmHost.set(n.at, -1); }
    extras.push({ kind: "npc", before: Math.min(1, endIdx), hosts });
  }

  // Landmarks nobody placed become set pieces of their own, spread through the region.
  const left = region.landmarks.filter((l) => !lmHost.has(l.id));
  left.forEach((l, k) => {
    const hosts = empty();
    hosts.landmarks.push(l.id);
    for (const o of content.objectsHere()) if (!placedObj.has(o.id) && o.at === l.id) { hosts.objects.push(o.id); placedObj.add(o.id); }
    const before = Math.max(1, Math.min(endIdx, Math.round(((k + 1) * endIdx) / (left.length + 1))));
    extras.push({ kind: "landmark", before, hosts });
    lmHost.set(l.id, -1);
  });

  // Remaining objects: signs near the start, everything else mid-region.
  const rest = content.objectsHere().filter((o) => !placedObj.has(o.id));
  if (rest.length) {
    const signs = rest.filter((o) => o.type === "sign");
    const others = rest.filter((o) => o.type !== "sign");
    if (signs.length) extras.push({ kind: "objects", before: Math.min(1, endIdx), hosts: { landmarks: [], npcs: [], objects: signs.map((o) => o.id) } });
    if (others.length) extras.push({ kind: "objects", before: Math.max(1, Math.floor(endIdx / 2)), hosts: { landmarks: [], npcs: [], objects: others.map((o) => o.id) } });
  }
  return { byBeat, extras, doorOfBeat };
}

function placeInFight(places: FightPlace[], content: Content, byBeat: HostSet[], lmHost: Map<string, number>, extras: Extra[], placedObj: Set<string>): void {
  const fight = fightBeat(content.region);
  for (const { id, sends } of places) {
    const from = lmHost.get(id);
    if (from !== undefined) byBeat[from]!.landmarks = byBeat[from]!.landmarks.filter((l) => l !== id);
    if (sends && content.region.layout === "top_arena") {
      const hosts = empty();
      hosts.landmarks.push(id);
      for (const o of content.objectsHere()) if (o.at === id && !placedObj.has(o.id)) { hosts.objects.push(o.id); placedObj.add(o.id); }
      extras.push({ kind: "landmark", before: fight, fight, hosts });
      lmHost.set(id, -1);
      continue;
    }
    byBeat[fight]!.landmarks.push(id);
    lmHost.set(id, fight);
  }
}

function standAtLandmarks(spec: GameSpec, content: Content, byBeat: HostSet[], lmHost: Map<string, number>, inFight: Set<string>): void {
  const beats = content.region.beats;
  const gated = content.objectsHere().filter((o) => o.type === "door" && !!o.gate && !beats.some((b) => b.beat === "key_door" && b.ref === o.id));
  const shutBetween = (from: number, to: number) =>
    beats.some((b, k) => k > from && k <= to && (b.beat === "key_door" || b.beat === "puzzle" || b.beat === "boss"))
    || gated.some((o) => { const k = lmHost.get(o.at); return k !== undefined && k >= from && k < to; });
  byBeat.forEach((hosts, i) => {
    for (const id of [...hosts.npcs]) {
      const at = spec.npcs.find((n) => n.id === id)?.at;
      const to = at && !inFight.has(at) ? lmHost.get(at) : undefined;
      if (to === undefined || to < 0 || to === i || shutBetween(i, to)) continue;
      hosts.npcs.splice(hosts.npcs.indexOf(id), 1);
      byBeat[to]!.npcs.push(id);
    }
  });
}

/** Props for a spawn of a spec object. */
export function objectProps(o: WorldObject): SpawnProps | undefined {
  const p: SpawnProps = {};
  if (o.gate) p.gate = { kind: o.gate.kind, ref: o.gate.ref, n: o.gate.n };
  if (o.item) p.item = o.item;
  if (o.flag) p.flag = o.flag;
  if (o.text) p.text = o.text;
  if (o.hidden) p.hidden = true;
  if (o.type === "portal" && o.text) p.toArea = o.text;
  return Object.keys(p).length ? p : undefined;
}

/**
 * Drop the hosted things around (x, y). `spot(i)` returns the i-th free
 * position near the centre; layouts provide one that respects their grid.
 */
export function placeHosts(
  b: AreaBuilder,
  spec: GameSpec,
  hosts: HostSet,
  centre: { x: number; y: number },
  spot: (i: number) => { x: number; y: number },
  landmarkDecor: (id: string, x: number, y: number) => void,
): Spawn[] {
  const out: Spawn[] = [];
  let k = 0;
  const next = () => (k++ === 0 ? centre : spot(k - 1));
  for (const id of hosts.landmarks) {
    const p = next();
    b.anchor(id, p.x, p.y);
    landmarkDecor(id, p.x, p.y);
  }
  for (const id of hosts.npcs) {
    const n: Npc | undefined = spec.npcs.find((x) => x.id === id);
    if (!n) continue;
    const p = next();
    out.push(b.spawn("npc", n.id, p.x, p.y));
  }
  for (const id of hosts.objects) {
    const o = spec.objects.find((x) => x.id === id);
    if (!o) continue;
    const p = next();
    const props = objectProps(o);
    out.push(b.spawn("object", o.id, p.x, p.y, props ? { props } : {}));
  }
  return out;
}

export const landmarkSlot = slot.landmark;
