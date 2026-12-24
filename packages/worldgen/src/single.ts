import { GEN_ONE_COPY, GEN_ONE_COPY_SIDE, type BuiltWorld, type GameSpec, type Item, type Spawn } from "@gen/spec";
import { progress } from "./check";

const SINGLE_KINDS = new Set<Item["kind"]>(["key", "quest", "ability", "weapon"]);
const GIVERS = new Set(["chest", "pickup"]);

export interface PlacedCopy {
  area: string;
  spawn: Spawn;
  written: boolean;
}

export const oneCopySince = (spec: GameSpec): number => (spec.meta.view === "side" ? GEN_ONE_COPY_SIDE : GEN_ONE_COPY);

export const hasOneCopyRule = (spec: GameSpec): boolean => !spec.open && (spec.meta.gen ?? 1) >= oneCopySince(spec);

export function neededItems(spec: GameSpec): Set<string> {
  const out = new Set<string>();
  const gates = [...spec.regions.flatMap((r) => r.connections.map((c) => c.gate)), ...spec.objects.map((o) => o.gate)];
  for (const g of gates) {
    if (g?.kind === "key" || g?.kind === "items") out.add(g.ref);
    if (g?.kind === "ability") for (const i of spec.items) if (i.kind === "ability" && i.ref === g.ref) out.add(i.id);
  }
  for (const q of spec.quests) for (const s of q.stages) if (s.objective.type === "collect" || s.objective.type === "deliver") out.add(s.objective.ref);
  return out;
}

export function mayDouble(spec: GameSpec): boolean {
  if (spec.open) return false;
  const needed = neededItems(spec);
  return spec.items.some((i) => {
    if (!SINGLE_KINDS.has(i.kind) || !needed.has(i.id)) return false;
    const beats = spec.regions.flatMap((r) => r.beats.map((b, at) => ({ r, b, at }))).filter(({ b }) => b.beat === "treasure" && b.ref === i.id);
    const objects = spec.objects.filter((o) => GIVERS.has(o.type) && o.item === i.id);
    if (beats.length + objects.length !== 1) return beats.length + objects.length > 1;
    const doorBefore = (r: GameSpec["regions"][number], at: number) => r.beats.some((b, k) => b.beat === "key_door" && k < at);
    return objects.length === 1 ? spec.regions.some((r) => doorBefore(r, r.beats.length)) : doorBefore(beats[0]!.r, beats[0]!.at);
  });
}

export function singleItems(spec: GameSpec, world: BuiltWorld): Set<string> {
  const most = new Map<string, number>();
  const spent = new Map<string, number>();
  const ask = (id: string, n: number) => most.set(id, Math.max(most.get(id) ?? 0, n));
  const spend = (id: string, n: number) => spent.set(id, (spent.get(id) ?? 0) + n);
  const lock = (g: { kind: string; ref: string; n: number } | undefined) => {
    if (g?.kind === "key") spend(g.ref, 1);
    if (g?.kind === "items") ask(g.ref, g.n);
  };
  for (const a of Object.values(world.areas)) {
    for (const s of a.spawns) {
      lock(s.props?.gate);
      const type = s.objectType ?? spec.objects.find((o) => o.id === s.ref)?.type;
      if (type === "altar" && s.props?.item) spend(s.props.item, 1);
    }
    for (const e of a.exits) lock(e.gate);
  }
  for (const q of spec.quests) for (const { objective: o } of q.stages) {
    if (o.type === "collect") ask(o.ref, o.n);
    if (o.type === "deliver") spend(o.ref, Math.max(1, o.n));
  }
  const needed = neededItems(spec);
  return new Set(spec.items.filter((i) => SINGLE_KINDS.has(i.kind) && needed.has(i.id) && (most.get(i.id) ?? 0) <= 1 && (spent.get(i.id) ?? 0) <= 1).map((i) => i.id));
}

export function copiesOf(spec: GameSpec, world: BuiltWorld, item: string): PlacedCopy[] {
  const out: PlacedCopy[] = [];
  for (const [area, a] of Object.entries(world.areas)) for (const spawn of a.spawns) {
    const object = spawn.kind === "object" ? spec.objects.find((o) => o.id === spawn.ref) : undefined;
    const type = spawn.objectType ?? object?.type ?? "";
    const holds = spawn.kind === "pickup" ? spawn.ref : spawn.kind === "object" && GIVERS.has(type) ? spawn.props?.item : undefined;
    if (holds === item) out.push({ area, spawn, written: !!object });
  }
  return out;
}

function remove(world: BuiltWorld, copy: PlacedCopy): void {
  const area = world.areas[copy.area]!;
  area.spawns = area.spawns.filter((s) => s !== copy.spawn);
  const x = Math.floor(copy.spawn.x) + 1.4, y = Math.floor(copy.spawn.y) + 0.3;
  area.decor = area.decor.filter((d) => !(d.light && Math.abs(d.x - x) < 0.02 && Math.abs(d.y - y) < 0.02));
}

export function keepOneCopy(spec: GameSpec, world: BuiltWorld): void {
  if (!hasOneCopyRule(spec)) return;
  for (const item of singleItems(spec, world)) {
    const copies = copiesOf(spec, world, item);
    if (copies.length < 2) continue;
    const inTime = () => {
      const got = progress(spec, world, { without: item, provenPlates: true, gatedFlags: true, onGround: true }).collected;
      return (c: PlacedCopy) => got.has(`${c.area}/${c.spawn.uid}`);
    };
    const reached = inTime();
    const written = copies.filter((c) => c.written);
    const made = copies.filter((c) => !c.written);
    if (written.some(reached)) {
      for (const c of made) remove(world, c);
      continue;
    }
    const place = made.find((c) => reached(c) && (!written.length || written.some((w) => w.area === c.area)));
    if (!place) continue;
    const mover = written.find((w) => w.area === place.area && !w.spawn.props?.gate);
    if (mover) {
      const from = { x: mover.spawn.x, y: mover.spawn.y };
      mover.spawn.x = place.spawn.x;
      mover.spawn.y = place.spawn.y;
      if (inTime()(mover)) {
        const area = world.areas[place.area]!;
        area.spawns = area.spawns.filter((s) => s !== place.spawn);
        for (const c of made) if (c !== place) remove(world, c);
        continue;
      }
      mover.spawn.x = from.x;
      mover.spawn.y = from.y;
    }
    if (written.some((w) => spec.quests.some((q) => q.stages.some((s) => s.objective.ref === w.spawn.ref)))) continue;
    for (const c of copies) if (c !== place) remove(world, c);
  }
}
