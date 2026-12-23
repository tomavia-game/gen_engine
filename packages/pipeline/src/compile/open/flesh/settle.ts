import { CREATURES, ECONOMY, JOBS, PROPERTY, type Action, type Cond, type GameSpec, type Quest, type QuestStage } from "@gen/spec";
import { fittingEvents } from "./fit";
import { lootFor, isStreet } from "./build";
import type { OpenCtx } from "../context";
import { stageRemoved } from "../stagedrop";

type Fix = (m: string) => void;
const TAMABLE = new Set(["herd", "pet", "steed"]);
const main = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";

export function obtainable(spec: GameSpec, bot = false): Set<string> {
  const out = new Set<string>();
  const add = (x: string) => x && out.add(x);
  for (const i of spec.player.items) add(i.item);
  for (const n of spec.npcs) for (const s of n.shop) add(s.item);
  for (const q of spec.quests) for (const a of [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])]) if (a.do === "give_item" || a.do === "spawn_item") add(a.ref);
  for (const r of spec.rules) for (const a of r.do) if (a.do === "give_item" || a.do === "spawn_item") add(a.ref);
  for (const ob of spec.objects) add(ob.item);
  for (const e of [...spec.enemies, ...spec.bosses]) for (const d of e.drops ?? []) add(d.item);
  for (const b of spec.blocks ?? []) if (b.kind !== "crop" && (b.abundance > 0 || b.item)) for (const d of b.drops) add(d.item);
  for (const c of spec.creatures ?? []) if (c.kind !== "fish") for (const d of c.drops) add(d.item);
  for (const c of spec.creatures ?? []) if (c.kind === "herd" && c.gives) add(c.gives);
  const rod = spec.items.find((i) => i.kind === "tool" && i.ref === "rod");
  for (let pass = 0; pass < 4; pass++) {
    for (const r of spec.recipes ?? []) if (r.inputs.every((x) => out.has(x.item))) add(r.item);
    if (bot) continue;
    if (rod && out.has(rod.id)) for (const c of spec.creatures ?? []) if (c.kind === "fish") for (const d of c.drops) add(d.item);
    for (const b of spec.blocks ?? []) {
      if (b.kind !== "crop") continue;
      const seed = spec.items.find((i) => i.kind === "seed" && i.ref === b.id);
      if (seed && out.has(seed.id)) for (const d of b.drops) add(d.item);
    }
  }
  return out;
}

function placeOf(spec: GameSpec, q: Quest): string {
  const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
  return giver?.at || q.mission?.at || spec.open?.home || "";
}

function replaceStage(spec: GameSpec, q: Quest, si: number, why: string, fix: Fix): number {
  const st = q.stages[si]!;
  if (q.stages.length > 1) {
    q.stages.splice(si, 1);
    for (const m of stageRemoved(spec.rules, q.id, si, "before")) fix(m);
    fix(`mission ${q.id}: stage ${si + 1} (${st.objective.type}) dropped: ${why}`);
    return si - 1;
  }
  const to = st.objective.to || placeOf(spec, q);
  const giver = q.mission?.giver ?? "";
  st.objective = to ? { type: "reach", ref: to, to: "", n: 1 } : { type: "talk", ref: giver, to: "", n: 1 };
  delete st.timer;
  delete st.fail;
  st.text = "";
  fix(`mission ${q.id}: its ${why.split(":")[0]} stage became ${st.objective.type} ${st.objective.ref}`);
  return si;
}

function landmarksOfKind(spec: GameSpec, kind: string): string[] {
  const home = spec.open?.home ?? "";
  return spec.regions.filter((r) => r.layout === "top_open").flatMap((r) => r.landmarks).filter((l) => l.id !== home && (!kind || (l.poi ?? "landmark") === kind)).map((l) => l.id);
}

function hidesCollectible(spec: GameSpec): boolean {
  const ex = spec.open?.explore;
  return !!ex?.collectible && ex.secrets > 0;
}

function hidesSecrets(spec: GameSpec): boolean {
  const ex = spec.open?.explore;
  return !!ex && (ex.secrets > 0 || ex.interiors > 0);
}

export function moneyBefore(spec: GameSpec, q: Quest, stage = 0): number {
  const byId = new Map(spec.quests.map((x) => [x.id, x]));
  const seen = new Set<string>();
  const stack = (q.mission?.requires ?? []).filter((g) => g.kind === "quest").map((g) => g.ref);
  const tier = (n: number) => Math.max(0, Math.min(5, n));
  const stagesPay = (stages: QuestStage[]) => {
    let m = 0;
    for (const st of stages) {
      for (const a of st.then) if (a.do === "give_money") m += ECONOMY.reward[tier(a.n)] ?? 0;
      const job = st.objective.type === "job" ? (spec.jobs ?? []).find((j) => j.id === st.objective.ref) : undefined;
      if (job) m += (JOBS.pay[Math.max(1, Math.min(5, job.pay)) - 1] ?? 0) * Math.max(1, st.objective.n);
    }
    return m;
  };
  let money = spec.player.items.filter((x) => x.item === spec.progression.currency).reduce((s, x) => s + x.n, 0) + stagesPay(q.stages.slice(0, stage));
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    const r = byId.get(id);
    if (!r?.mission || !main(r)) continue;
    money += ECONOMY.reward[tier(r.mission.reward)] ?? 0;
    for (const a of r.rewards) if (a.do === "give_money") money += ECONOMY.reward[tier(a.n)] ?? 0;
    money += stagesPay(r.stages);
    stack.push(...r.mission.requires.filter((g) => g.kind === "quest").map((g) => g.ref));
  }
  return money;
}

export function settleStages(spec: GameSpec, oc: OpenCtx | null, fix: Fix): void {
  const creatures = spec.creatures ?? [];
  const jobs = spec.jobs ?? [];
  const props = spec.properties ?? [];
  const tailOk = !oc || !!oc.settings || oc.plan.objectives.includes("tail");
  const has = obtainable(spec);
  const botHas = obtainable(spec, true);
  const district = (rid: string | undefined) => spec.regions.find((r) => r.id === rid && r.layout === "top_open");
  const landmarkRegion = (id: string) => spec.regions.find((r) => r.landmarks.some((l) => l.id === id));
  for (const q of spec.quests) {
    if (!q.mission) continue;
    for (let si = 0; si < q.stages.length; si++) {
      const st = q.stages[si]!;
      const o = st.objective;
      switch (o.type) {
        case "tame": {
          const fit = creatures.filter((c) => TAMABLE.has(c.kind) && c.food && (main(q) ? botHas : has).has(c.food));
          const any = creatures.filter((c) => TAMABLE.has(c.kind) && c.food);
          if (!any.length) {
            si = replaceStage(spec, q, si, "tame: the game has no animal that can be tamed", fix);
            break;
          }
          if (o.ref && !any.some((c) => c.id === o.ref)) (o.ref = ""), fix(`mission ${q.id}: tame names no tamable animal; any will do`);
          o.n = Math.max(1, Math.min(2, o.n));
          const pick = fit.find((c) => !o.ref || c.id === o.ref);
          if (pick) break;
          const c = any.find((x) => !o.ref || x.id === o.ref)!;
          const feeds = CREATURES.feeds[Math.max(0, Math.min(4, c.hp - 1))] ?? 3;
          const at = placeOf(spec, q);
          if ((st.begin ?? []).filter((a) => a.do !== "call").length < 2 && at) {
            st.begin = [...(st.begin ?? []), { do: "spawn_item", ref: c.food, n: Math.min(12, feeds * o.n), at, text: "" }];
            fix(`mission ${q.id}: nothing the bot can get gives ${c.food}; the tame stage puts some down at ${at}`);
          }
          break;
        }
        case "job": {
          if (!jobs.length) {
            si = replaceStage(spec, q, si, "job: the game has no side jobs", fix);
            break;
          }
          if (o.ref && !jobs.some((j) => j.id === o.ref)) o.ref = "";
          o.n = Math.max(1, Math.min(3, o.n));
          break;
        }
        case "buy": {
          if (!props.length) {
            si = replaceStage(spec, q, si, "buy: the game has no places to buy", fix);
            break;
          }
          if (!props.some((p) => p.id === o.ref)) {
            o.ref = [...props].sort((a, b) => a.price - b.price)[0]!.id;
            fix(`mission ${q.id}: buy names no place for sale; it buys ${o.ref}`);
          }
          o.n = 1;
          break;
        }
        case "tail": {
          const npc = spec.npcs.find((n) => n.id === o.ref);
          const toOk = !!o.to && !!district(landmarkRegion(o.to)?.id);
          if (!tailOk || !npc || !district(npc.region) || !toOk) {
            const why = !tailOk ? "tail: the game has no stealth" : "tail: it follows nobody on the streets to a district landmark";
            if (toOk) {
              st.objective = { type: "reach", ref: o.to, to: "", n: 1 };
              st.text = "";
              delete st.fail;
              fix(`mission ${q.id}: stage ${si + 1} became reaching ${o.to} (${why})`);
            } else si = replaceStage(spec, q, si, why, fix);
            break;
          }
          delete st.timer;
          break;
        }
        case "discover": {
          if (o.ref === "secret" && !hidesSecrets(spec)) (o.ref = ""), fix(`mission ${q.id}: nothing is hidden in this world; the stage finds any new place`);
          if (o.ref === "collectible" && !hidesCollectible(spec)) (o.ref = "secret"), fix(`mission ${q.id}: the world hides no collectible; the stage finds hidden stashes`);
          if (o.ref === "secret" || o.ref === "collectible") {
            o.n = Math.max(1, Math.min(3, o.n));
            break;
          }
          let places = landmarksOfKind(spec, o.ref);
          if (!places.length && o.ref) {
            fix(`mission ${q.id}: no ${o.ref} to find; the stage finds any new place`);
            o.ref = "";
            places = landmarksOfKind(spec, "");
          }
          if (!places.length) {
            si = replaceStage(spec, q, si, "discover: the world has no places to find", fix);
            break;
          }
          if (o.n > places.length) (o.n = places.length), fix(`mission ${q.id}: discover asks for more than the world has; ${o.n} now`);
          o.n = Math.max(1, o.n);
          break;
        }
      }
    }
  }
  const cropFish = new Set<string>();
  for (const b of spec.blocks ?? []) if (b.kind === "crop") for (const d of b.drops) cropFish.add(d.item);
  for (const c of creatures) if (c.kind === "fish") for (const d of c.drops) cropFish.add(d.item);
  const rod = spec.items.find((i) => i.kind === "tool" && i.ref === "rod");
  const fished = new Set<string>();
  if (rod && botHas.has(rod.id)) for (const c of creatures) if (c.kind === "fish") for (const d of c.drops) fished.add(d.item);
  for (const q of spec.quests.filter(main)) {
    for (const st of q.stages) {
      const o = st.objective;
      if (!["gather", "collect", "deliver"].includes(o.type) || !o.ref || botHas.has(o.ref) || (!cropFish.has(o.ref) && has.has(o.ref))) continue;
      if (o.type !== "gather" && fished.has(o.ref)) continue;
      if (o.type === "gather") {
        const plant = (spec.blocks ?? []).find((b) => b.kind === "plant" && b.abundance > 0 && b.drops.length < 3) ?? (spec.blocks ?? []).find((b) => b.kind !== "crop" && b.abundance > 0 && b.drops.length < 3);
        if (plant) {
          plant.drops.push({ item: o.ref, n: 1 });
          botHas.add(o.ref);
          fix(`mission ${q.id}: ${o.ref} ${cropFish.has(o.ref) ? "only grew or was fished" : "came from nothing the bot can reach"}; ${plant.id} now drops it too`);
          continue;
        }
      }
      const at = placeOf(spec, q);
      if (at && (st.begin ?? []).filter((a) => a.do !== "call").length < 2) {
        st.begin = [...(st.begin ?? []), { do: "spawn_item", ref: o.ref, n: Math.max(1, o.n), at, text: "" }];
        fix(`mission ${q.id}: ${o.ref} ${cropFish.has(o.ref) ? "only grew or was fished" : "came from nothing the bot can reach"}; the stage puts it down at ${at}`);
      }
    }
  }
}

export function settleBuys(spec: GameSpec, fix: Fix): void {
  for (const q of spec.quests) {
    if (!q.mission || !main(q)) continue;
    for (const [si, st] of q.stages.entries()) {
      if (st.objective.type !== "buy") continue;
      const pr = (spec.properties ?? []).find((p) => p.id === st.objective.ref);
      if (!pr) continue;
      const price = () => PROPERTY.price[Math.max(1, Math.min(5, pr.price)) - 1]!;
      if (moneyBefore(spec, q, si) >= price()) continue;
      if (pr.price > 1) (pr.price = 1), fix(`property ${pr.id}: a story mission buys it; price tier 1`);
      const before = spec.quests.filter((x) => main(x) && x !== q && moneyBefore(spec, q, si) > 0 && x.mission!.kind === "story");
      const chain = requiredChain(spec, q);
      for (const id of chain) {
        if (moneyBefore(spec, q, si) >= price()) break;
        const r = spec.quests.find((x) => x.id === id);
        if (!r?.mission || r.mission.reward >= 4) continue;
        const was = r.mission.reward;
        while (r.mission.reward < 4 && moneyBefore(spec, q, si) < price()) r.mission.reward++;
        fix(`mission ${r.id}: reward tier ${was} -> ${r.mission.reward} so ${q.id} can buy ${pr.id}`);
      }
      void before;
      if (moneyBefore(spec, q, si) >= price()) continue;
      st.objective = { type: "reach", ref: pr.at, to: "", n: 1 };
      st.text = "";
      st.then = [...st.then, { do: "give_property", ref: pr.id, n: 0, at: "", text: "" }];
      fix(`mission ${q.id}: the story cannot pay for ${pr.id}; the stage reaches it and the mission hands it over`);
    }
  }
}

function requiredChain(spec: GameSpec, q: Quest): string[] {
  const out: string[] = [];
  let cur: Quest | undefined = q;
  const seen = new Set<string>([q.id]);
  while (cur) {
    const next: string | undefined = cur.mission?.requires.filter((g) => g.kind === "quest").map((g) => g.ref).find((id) => !seen.has(id) && main(spec.quests.find((x) => x.id === id) ?? ({} as Quest)));
    if (!next) break;
    seen.add(next);
    out.push(next);
    cur = spec.quests.find((x) => x.id === next);
  }
  return out;
}

function actionLists(spec: GameSpec): Action[][] {
  const out: Action[][] = [];
  for (const q of spec.quests) {
    out.push(q.rewards);
    for (const st of q.stages) out.push(st.then, ...(st.begin ? [st.begin] : []));
  }
  for (const d of spec.dialogues) for (const n of d.nodes) out.push(n.do, ...n.choices.map((c) => c.do));
  for (const r of spec.rules) out.push(r.do);
  return out;
}
function condLists(spec: GameSpec): Cond[][] {
  const out: Cond[][] = [];
  for (const r of spec.rules) out.push(r.if);
  for (const d of spec.dialogues) {
    out.push(...d.starts.map((s) => s.if));
    for (const n of d.nodes) out.push(...n.choices.map((c) => c.if ?? []));
  }
  for (const n of spec.npcs) for (const b of n.barks ?? []) out.push(b.if);
  for (const e of spec.open?.story?.endings ?? []) out.push(e.if);
  return out;
}

function removeItem(spec: GameSpec, id: string): void {
  spec.items = spec.items.filter((i) => i.id !== id);
  spec.player.items = spec.player.items.filter((x) => x.item !== id);
  if (spec.recipes) spec.recipes = spec.recipes.filter((r) => r.item !== id && !r.inputs.some((x) => x.item === id));
  for (const n of spec.npcs) n.shop = n.shop.filter((s) => s.item !== id);
  for (const b of spec.blocks ?? []) b.drops = b.drops.filter((d) => d.item !== id);
}

export function settleLife(spec: GameSpec, oc: OpenCtx | null, fix: Fix): void {
  const open = spec.open!;
  const lf = open.life;
  if (lf) {
    const wanted = oc?.flesh?.eventKinds;
    lf.eventKinds = lf.events > 0 ? (fittingEvents(spec, wanted) as typeof lf.eventKinds) : [];
    if (lf.events > 0 && !lf.eventKinds.length) (lf.events = 0), fix("street events: no kind fits this game; switched off");
    if (!lf.talk) lf.rob = false;
  }
  const comps = new Set((lf?.companions ?? []).map((c) => c.npc));
  const props = new Set((spec.properties ?? []).map((p) => p.id));
  const events = new Set(lf && lf.events > 0 ? fittingEvents(spec) : []);
  const npcs = new Set(spec.npcs.map((n) => n.id));
  for (const l of actionLists(spec)) {
    for (let i = l.length - 1; i >= 0; i--) {
      const a = l[i]!;
      if (a.do === "recruit" && !comps.has(a.ref)) {
        if (lf && npcs.has(a.ref) && lf.companions.length < 4) {
          lf.companions.push({ npc: a.ref, role: "fighter", weapon: "", after: "" });
          comps.add(a.ref);
          fix(`companion ${a.ref}: added for the recruit action that names them`);
        } else (l.splice(i, 1), fix(`recruit ${a.ref}: not a companion; removed`));
      } else if (a.do === "dismiss" && a.ref && !comps.has(a.ref)) l.splice(i, 1), fix(`dismiss ${a.ref}: not a companion; removed`);
      else if (a.do === "give_property" && !props.has(a.ref)) l.splice(i, 1), fix(`give_property ${a.ref}: no such place; removed`);
      else if (a.do === "world_event" && !events.has(a.ref)) l.splice(i, 1), fix(`world_event ${a.ref}: this game cannot run it; removed`);
    }
  }
  for (const l of condLists(spec)) {
    for (let i = l.length - 1; i >= 0; i--) {
      const c = l[i]!;
      if ((c.test === "has_companion" && c.ref && !comps.has(c.ref)) || (c.test === "owns" && !props.has(c.ref))) l.splice(i, 1), fix(`condition ${c.test} ${c.ref}: names nothing in the game; removed`);
    }
  }
  if (lf && !lf.talk && !lf.events && !lf.companions.length) delete open.life;
}

export function settleWild(spec: GameSpec, fix: Fix): void {
  const open = spec.open!;
  const rods = spec.items.filter((i) => i.kind === "tool" && i.ref === "rod");
  const fish = (spec.creatures ?? []).filter((c) => c.kind === "fish");
  if (fish.length && !rods.length) (spec.creatures = (spec.creatures ?? []).filter((c) => c.kind !== "fish")), fix("fish: no rod to catch them with; removed");
  if (rods.length && !fish.length) for (const r of rods) removeItem(spec, r.id), fix(`item ${r.id}: a rod with no fish; removed`);
  if (open.needs && open.needs.hunger > 0) {
    const has = obtainable(spec);
    if (!spec.items.some((i) => i.kind === "food" && has.has(i.id))) {
      open.needs.hunger = 0;
      fix("hunger: no food can be had; switched off");
    }
  }
  if (open.needs && !open.needs.hunger && !open.needs.warmth) delete open.needs;
  for (const b of spec.blocks ?? []) if (b.kind === "crop" && b.solid) b.solid = false;
  for (const it of spec.items) if (it.kind === "food") it.n = Math.max(1, Math.min(5, it.n || 1));
  for (const it of spec.items) if (it.kind === "seed" && !(spec.blocks ?? []).some((b) => b.id === it.ref && b.kind === "crop")) (it.kind = "material"), (it.ref = ""), fix(`item ${it.id}: a seed of no crop; a material now`);
  if (spec.creatures && !spec.creatures.length) delete spec.creatures;
}

export function settleExplore(spec: GameSpec, fix: Fix): void {
  const ex = spec.open?.explore;
  const climbs = () => spec.player.abilities.includes("climb") || spec.items.some((i) => i.kind === "ability" && i.ref === "climb");
  if (ex) {
    if (ex.roofs > 0 && !climbs()) (spec.player.abilities.push("climb"), fix("roofs can be climbed: the player starts able to climb"));
    const ok = new Set(lootFor(spec.items, 99));
    ex.loot = ex.loot.filter((x) => ok.has(x));
    if (!ex.loot.length) ex.loot = lootFor(spec.items);
    if (ex.collectible && (!ex.secrets || spec.items.find((i) => i.id === ex.collectible)?.kind !== "collectible")) ex.collectible = "";
    if (!ex.interiors && !ex.roofs && !ex.secrets) delete spec.open!.explore;
  }
  if (!hidesSecrets(spec)) for (const it of spec.items) if (it.kind === "note") (it.kind = "collectible"), (it.ref = ""), fix(`note ${it.id}: nothing hides it; a collectible now`);
  const landmarks = new Map(spec.regions.flatMap((r) => r.landmarks).map((l) => [l.id, l]));
  for (const r of spec.rules) if (r.on === "entered_building" && r.ref && !landmarks.get(r.ref)?.interior) (fix(`rule ${r.id}: ${r.ref} has no inside; any building will do`), (r.ref = ""));
}

export function settleSneak(spec: GameSpec, fix: Fix): void {
  const byId = new Map(spec.quests.map((q) => [q.id, q]));
  const grants = (acts: Action[]) => acts.some((a) => a.do === "grant_ability" && a.ref === "sneak");
  const grantedBefore = (q: Quest, si: number): boolean => {
    if (q.stages.slice(0, si).some((st) => grants([...(st.begin ?? []), ...st.then]))) return true;
    const seen = new Set<string>();
    const stack = (q.mission?.requires ?? []).filter((g) => g.kind === "quest").map((g) => g.ref);
    while (stack.length) {
      const r = byId.get(stack.pop()!);
      if (!r || seen.has(r.id)) continue;
      seen.add(r.id);
      if (grants(r.rewards) || r.stages.some((st) => grants([...(st.begin ?? []), ...st.then]))) return true;
      stack.push(...(r.mission?.requires ?? []).filter((g) => g.kind === "quest").map((g) => g.ref));
    }
    return false;
  };
  const seen = spec.quests.some((q) => q.stages.some((st: QuestStage, si) => (st.fail ?? []).some((f) => f.kind === "spotted") && !grantedBefore(q, si)));
  if (seen && !spec.player.abilities.includes("sneak") && !spec.items.some((i) => i.kind === "ability" && i.ref === "sneak")) {
    spec.player.abilities.push("sneak");
    fix("a stage fails when the player is seen: the player starts able to sneak");
  }
}

export function settleActs(spec: GameSpec, fix: Fix): void {
  const story = spec.open?.story;
  if (!story?.acts.length) return;
  const used = new Set(spec.quests.filter((q) => main(q)).map((q) => q.mission!.act ?? 1));
  const keep = story.acts.map((_, i) => i + 1).filter((a) => used.has(a));
  if (keep.length === story.acts.length || !keep.length) return;
  const map = new Map(keep.map((a, i) => [a, i + 1]));
  const dropped = story.acts.length - keep.length;
  story.acts = keep.map((a) => story.acts[a - 1]!);
  for (const q of spec.quests) {
    if (!q.mission?.act) continue;
    const a = q.mission.act;
    q.mission.act = map.get(a) ?? Math.max(1, Math.min(keep.length, [...map].filter(([k]) => k <= a).pop()?.[1] ?? 1));
  }
  fix(`story: ${dropped} act(s) had no story mission; acts renumbered`);
}

export function settleFlesh(spec: GameSpec, oc: OpenCtx | null, fix: Fix): void {
  if (!spec.open) return;
  settleWild(spec, fix);
  settleStages(spec, oc, fix);
  settleBuys(spec, fix);
  settleLife(spec, oc, fix);
  settleExplore(spec, fix);
  settleSneak(spec, fix);
  settleActs(spec, fix);
  if (spec.jobs && !spec.jobs.length) delete spec.jobs;
  if (spec.properties && !spec.properties.length) delete spec.properties;
  void isStreet;
}
