/**
 * Directors: what the open-world bot does next.
 *
 * `guideGoal` reads only what a player sees: the engine's guide line and its target
 * (an entity to follow, a point, or "the way to" an exit). Following it, and doing the
 * obvious thing on arrival, is the bot's first choice everywhere, so every run also
 * tests the guide's truthfulness. `missionDirector` wraps it for one mission: take the
 * offer from the giver, follow the guide through the stages, and fall back to the
 * bot's own skills only where the guide has no single place to point at (escape,
 * gather, craft, build).
 */
import { Flag, type GameSpec, type Objective, type SimState } from "@gen/spec";
import type { Director, OpenBot } from "./bot";
import type { Goal } from "./types";
import { skillGoal } from "./skills";
import { shoppingList } from "./arms";

/** The obvious goal for where the guide points, or null when it points nowhere. */
export function guideGoal(bot: OpenBot): Goal | null {
  const st = bot.state;
  const g = st.guide;
  if (!g) return null;
  const why = `guide: ${g.instruction}`;
  const t = g.target;
  if (!t) return null;
  const e = t.entity !== undefined ? st.entities.find((x) => x.id === t.entity) : undefined;
  // A push-block puzzle (a plate that opens the way): the block nearest the plate goes onto it.
  if (/^Push the block onto /.test(g.instruction)) {
    const plate = e && e.variant === "pressure_plate" ? e : st.entities.filter((x) => x.variant === "pressure_plate").sort((a, b) => Math.hypot(a.x - t.x, a.y - t.y) - Math.hypot(b.x - t.x, b.y - t.y))[0];
    const block = plate ? st.entities.filter((x) => x.variant === "push_block").sort((a, b) => Math.hypot(a.x - plate.x, a.y - plate.y) - Math.hypot(b.x - plate.x, b.y - plate.y))[0] : undefined;
    if (plate && block) return { kind: "push", area: st.areaId, plate: { x: plate.x, y: plate.y }, block: { x: block.x, y: block.y }, why };
  }
  if (e) {
    switch (e.kind) {
      case "npc": return { kind: "talk", area: st.areaId, npc: e.ref, x: e.x, y: e.y, why };
      case "boss": return { kind: "boss", area: st.areaId, ref: e.ref, x: e.x, y: e.y, why };
      case "enemy": return { kind: "hunt", area: st.areaId, refs: [e.ref], x: e.x, y: e.y, why };
      case "pickup": return { kind: "go", area: st.areaId, x: e.x, y: e.y, r: 0.4, why, feet: true };
      case "vehicle": {
        const mine = st.open?.vehicle?.entity === e.id;
        if (mine) break;
        if (/^(Wreck|Destroy|Smash|Stop|Catch|Ram)/i.test(g.instruction)) return { kind: "smash", area: st.areaId, entity: e.id, x: e.x, y: e.y, why };
        // Any vehicle will do and this one keeps wedging on the way: take another, as a person would.
        const qv = st.quests.find((x) => x.id === bot.quest && x.state === "active");
        const obj = qv ? bot.spec.quests.find((x) => x.id === bot.quest)?.stages[qv.stage]?.objective : undefined;
        const any = !obj || ((obj.type === "drive" || obj.type === "reach" || obj.type === "race") && obj.ref !== e.ref);
        const other = any ? bot.driver.insteadOf(e.id) : null;
        if (other) return { kind: "board", area: st.areaId, entity: other.id, x: other.x, y: other.y, why: `${why} (another ride: this one keeps getting stuck)` };
        return { kind: "board", area: st.areaId, entity: e.id, x: e.x, y: e.y, why };
      }
      case "object": {
        if (/^(Smash|Break|Destroy|Wreck)/i.test(g.instruction) || e.variant === "breakable") return { kind: "smash", area: st.areaId, entity: e.id, x: e.x, y: e.y, why };
        // Used by touch, not with a press: walk onto it.
        if (e.variant === "checkpoint" || e.variant === "pressure_plate") return { kind: "go", area: st.areaId, x: e.x, y: e.y, r: 0.4, why, feet: true };
        // A gated door opens by itself and counts when the player walks up to it: walk into the doorway.
        if (e.variant === "door" && bot.spec.objects.find((x) => x.id === e.ref)?.gate) return { kind: "go", area: st.areaId, x: e.x, y: e.y, r: 0.4, why, feet: true };
        return { kind: "use", area: st.areaId, ref: e.ref, entity: e.id, x: e.x, y: e.y, why };
      }
      default: break;
    }
  }
  // The way out of this area (or into a building): a target on an exit is walked onto, not stopped short of.
  const onExit = bot.area().exits.some((ex) => t.x >= ex.rect.x - 0.5 && t.x <= ex.rect.x + ex.rect.w + 0.5 && t.y >= ex.rect.y - 0.5 && t.y <= ex.rect.y + ex.rect.h + 0.5);
  if (t.label.startsWith("the way to ") || /^Leave /.test(g.instruction) || onExit) return { kind: "go", area: st.areaId, x: t.x, y: t.y, r: 0, why, exit: true };
  // A block on the target tile (a tree to chop, a seal to break): mine it.
  const s = bot.survival;
  const blk = s?.blockAt(t.x, t.y) ?? "";
  if (s && blk) {
    const b = s.blocks.get(blk);
    if (b && b.kind !== "station" && b.kind !== "built" && s.canMine(b)) return { kind: "mine", area: st.areaId, x: Math.floor(t.x) + 0.5, y: Math.floor(t.y) + 0.5, why };
  }
  return { kind: "go", area: st.areaId, x: t.x, y: t.y, r: 1.5, why };
}

/** Objective types whose progress needs the vehicle to arrive, not the player on foot. */
const VEHICLE_OBJECTIVES = new Set(["steal", "drive", "race", "escort", "job", "buy"]);

/** Follow the guide, and stand still (defending) when it has nothing to say. */
export const guideDirector: Director = (bot) => {
  const goal = guideGoal(bot) ?? { kind: "hold", area: bot.state.areaId, x: bot.me().x, y: bot.me().y, why: "the guide is silent" };
  return { goal, label: "guide" };
};

/** The objective of a quest's current stage. */
export function stageObjective(spec: GameSpec, st: SimState, quest: string): { o: Objective; stage: number; text: string } | null {
  const q = st.quests.find((x) => x.id === quest);
  const def = spec.quests.find((x) => x.id === quest);
  if (!q || !def || q.state !== "active") return null;
  const s = def.stages[q.stage];
  return s ? { o: s.objective, stage: q.stage, text: s.text } : null;
}

/** Where a mission is taken: its giver NPC (by placement) or its place (a landmark anchor). */
export function missionOrigin(bot: OpenBot, quest: string): { area: string; x: number; y: number; npc?: string } | null {
  const m = bot.spec.quests.find((q) => q.id === quest)?.mission;
  if (!m) return null;
  if (m.giver) {
    const pl = bot.body.know.placements(m.giver, "npc")[0];
    if (pl) return { area: pl.area, x: pl.spawn.x, y: pl.spawn.y, npc: m.giver };
  }
  if (m.at) {
    const a = bot.body.know.anchor(m.at)[0] ?? bot.body.know.anchor(`door:${m.at}`)[0];
    if (a) return a;
  }
  return null;
}

/**
 * Play one mission: take it from its giver, then follow the guide through its stages.
 * The label names the mission and stage for reports.
 */
export function missionDirector(quest: string): Director {
  return (bot) => {
    const st = bot.state;
    const q = st.quests.find((x) => x.id === quest);
    const title = bot.spec.quests.find((x) => x.id === quest)?.title ?? quest;
    if (!q) return { goal: { kind: "stuck", why: `mission ${quest}`, note: `The game has no quest ${quest}.` }, label: quest };
    if (q.state !== "active") {
      const label = `${quest} (${title}): take the mission`;
      // Another mission running blocks this one; the bot never starts one, so this is a leftover.
      const g = guideGoal(bot);
      const o = missionOrigin(bot, quest);
      if (!o) return { goal: { kind: "stuck", why: `take ${title}`, note: `Mission ${quest} has no giver or place in the built world.` }, label };
      // A mission about not being seen (a tail, a stage the Watch must not see) or keeping someone alive starts
      // clean: a person loses the law first rather than drag the pursuit into it.
      if ((st.open?.wanted?.level ?? 0) > 0 && quiet(bot.spec, quest)) return { goal: { kind: "escape", why: `lose the wanted level before ${title}` }, label };
      // The guide's own pointer is preferred when it leads to this giver.
      if (g && g.kind === "talk" && o.npc && g.npc === o.npc) return { goal: g, label };
      if (g && g.kind === "go" && g.exit && o.area !== st.areaId) return { goal: g, label };
      if (o.npc) return { goal: { kind: "talk", area: o.area, npc: o.npc, x: o.x, y: o.y, why: `take ${title} from ${o.npc}` }, label };
      return { goal: { kind: "go", area: o.area, x: o.x, y: o.y, r: 0.8, why: `take ${title} at its start`, feet: true }, label };
    }
    const so = stageObjective(bot.spec, st, quest);
    const label = `${quest} stage ${(so?.stage ?? 0) + 1} (${so?.text ?? ""})`;
    // Before a boss or a chase: spend the money on a better gun, rounds and heals, as a person would.
    const bossNext = bot.spec.quests.find((x) => x.id === quest)?.stages.slice(so?.stage ?? 0).some((s) => (s.objective.type === "defeat" && bot.spec.bosses.some((b) => b.id === s.objective.ref)) || s.objective.type === "chase");
    if (bossNext && !bot.prepped.has(quest) && !st.boss) {
      if (!bot.shopping.length) {
        // One shopping trip per mission: a list that ran out means the trip is over.
        if (bot.shopFor === quest) bot.prepped.add(quest);
        else {
          bot.shopping = shoppingList(bot.spec, st, (npc) => bot.body.know.placements(npc, "npc").length > 0);
          bot.shopFor = quest;
          if (!bot.shopping.length) bot.prepped.add(quest);
          else bot.say(`shopping: ${bot.shopping.map((p) => p.item).join(", ")}`);
        }
      }
      const p = bot.shopping[0];
      const o = p ? bot.body.know.placements(p.npc, "npc")[0] : undefined;
      if (p && o && !bot.recentlyFailed(`talk:${o.area}:${p.npc}`, 60)) return { goal: { kind: "talk", area: o.area, npc: p.npc, x: o.spawn.x, y: o.spawn.y, why: `buy ${bot.shopping.filter((s) => s.npc === p.npc).map((s) => s.item).join(", ")} before the fight` }, label };
      bot.shopping = [];
      bot.prepped.add(quest);
    }
    // Before a boss, hurt: rest at the nearest safehouse or bed first (it heals), as a person would rather than
    // walk into the fight at a third of their health. Once per mission.
    if (bossNext && !st.boss && !bot.rested.has(quest) && st.player.hp < st.player.maxHp * 0.6) {
      const rest = restPlace(bot);
      const since = bot.restSince.get(quest) ?? st.tick;
      bot.restSince.set(quest, since);
      // A rest place too far or refused (an enemy near): no more than a minute and a half on it.
      if (!rest || st.tick - since > 90 * 60) bot.rested.add(quest);
      else return { goal: { kind: "sleep", area: rest.area, x: rest.x, y: rest.y, why: `rest before the fight (health ${Math.round(st.player.hp)} of ${st.player.maxHp})` }, label };
    }
    const own = so ? skillGoal(bot, quest, so.o) : null;
    if (own) return { goal: own, label };
    const g = guideGoal(bot);
    // Objectives where the vehicle itself must arrive: stay at the wheel.
    if (g && g.kind === "go" && so && VEHICLE_OBJECTIVES.has(so.o.type)) {
      // A destination at a door is where the vehicle (or the escort) arrives, not a way in.
      if (g.exit && bot.area().open) (g.exit = false), (g.r = Math.max(g.r, 1.5));
      // Only a ride that the objective accepts gets there: drive, also after getting out of a wedged one.
      if (bot.driving() || so.o.type === "drive" || so.o.type === "race") g.drive = true;
    }
    if (g) return { goal: g, label };
    const qv = st.quests.find((x) => x.id === quest);
    if (qv?.target) {
      const t = qv.target;
      // The target is always in this area: when the real place is elsewhere it is the exit to take, walked onto.
      const onExit = bot.area().exits.some((ex) => t.x >= ex.rect.x - 0.5 && t.x <= ex.rect.x + ex.rect.w + 0.5 && t.y >= ex.rect.y - 0.5 && t.y <= ex.rect.y + ex.rect.h + 0.5);
      if (onExit || t.label.startsWith("the way to ")) return { goal: { kind: "go", area: st.areaId, x: t.x, y: t.y, r: 0, why: `quest target: ${qv.instruction}`, exit: true }, label };
      return { goal: { kind: "go", area: st.areaId, x: t.x, y: t.y, r: 1.5, why: `quest target: ${qv.instruction}` }, label };
    }
    // Inside a building or a special region with nothing here to point at (the last stage ended inside, a
    // found stash in a back room): this stage's place is outside, so go back out rather than wait in there.
    const inside = st.areaId.startsWith("int_") && !(so && ((so.o.ref && st.areaId.endsWith(so.o.ref)) || (so.o.to && st.areaId.endsWith(so.o.to))));
    if (inside && !(so?.o.ref && st.entities.some((e) => e.ref === so.o.ref && e.hp > 0))) {
      const out = bot.wayOut();
      if (out) return { goal: { kind: "go", area: st.areaId, x: out.x, y: out.y, r: 0, why: `back outside: ${qv?.instruction || "nothing to do in here"}`, exit: true }, label };
    }
    // Foes to defeat and the guide silent (none in sight): go where they live, the nearest of their spawn points
    // on the map (or a live one already streamed in).
    if (so && so.o.type === "defeat" && so.o.ref && !bot.spec.bosses.some((b) => b.id === so.o.ref)) {
      const me0 = bot.me();
      const live = st.entities.filter((e) => e.kind === "enemy" && e.ref === so.o.ref && e.hp > 0).sort((a, b) => Math.hypot(a.x - me0.x, a.y - me0.y) - Math.hypot(b.x - me0.x, b.y - me0.y))[0];
      const spawn = live ? undefined : bot.area().spawns.filter((s) => s.kind === "enemy" && s.ref === so.o.ref).sort((a, b) => Math.hypot(a.x - me0.x, a.y - me0.y) - Math.hypot(b.x - me0.x, b.y - me0.y))[0];
      // Ambient foes come from a district's enemy table: the nearest district (by its centre on the map) they live in.
      const home = live || spawn ? undefined : (bot.area().open?.districts ?? [])
        .filter((d) => !d.safe && bot.spec.regions.find((r) => r.id === d.regionId)?.enemies.some((x) => x.enemy === so.o.ref))
        .map((d) => d.center)
        .sort((a, b) => Math.hypot(a.x - me0.x, a.y - me0.y) - Math.hypot(b.x - me0.x, b.y - me0.y))[0];
      const at = live ?? spawn ?? home;
      if (at) return { goal: { kind: "hunt", area: st.areaId, refs: [so.o.ref], x: at.x, y: at.y, why: `find ${so.o.ref} where they live` }, label };
      // None of them here and this is not the open world (the hunt strayed through a door into a special region:
      // a stored game's bot stood in the finale's den until the softlock): they live outside, so go back out.
      const livesHere = bot.spec.regions.find((r) => r.id === bot.area().regionId)?.enemies.some((x) => x.enemy === so.o.ref);
      if (!bot.area().open && !livesHere) {
        const out = bot.wayOut();
        if (out) return { goal: { kind: "go", area: st.areaId, x: out.x, y: out.y, r: 0, why: `back outside to find ${so.o.ref}`, exit: true }, label };
      }
    }
    // No place to go: stand and defend (a timer, a wave, something that comes to the player).
    const me = bot.me();
    return { goal: { kind: "hold", area: st.areaId, x: me.x, y: me.y, why: qv?.instruction || "nothing to point at" }, label };
  };
}

/** Does a mission have a stage where a pursuit spoils it: a tail, an escort, or a fail on being seen? */
export function quiet(spec: GameSpec, quest: string): boolean {
  const q = spec.quests.find((x) => x.id === quest);
  return !!q?.stages.some((s) => s.objective.type === "tail" || s.objective.type === "escort" || (s.fail ?? []).some((f) => f.kind === "spotted"));
}

/** The nearest safehouse or bed of the world (by straight distance in the bot's area, else the first found). */
function restPlace(bot: OpenBot): { area: string; x: number; y: number } | null {
  const me = bot.me();
  let best: { area: string; x: number; y: number; d: number } | null = null;
  for (const a of Object.values(bot.sim.world.areas)) {
    for (const s of a.spawns) {
      if (s.kind !== "object" || (s.objectType !== "safehouse" && s.objectType !== "bed")) continue;
      const d = a.id === bot.state.areaId ? Math.hypot(s.x - me.x, s.y - me.y) : 1e6;
      if (!best || d < best.d) best = { area: a.id, x: s.x, y: s.y, d };
    }
  }
  return best && { area: best.area, x: best.x, y: best.y };
}

/** Is any hostile pursuing the player? */
export function pursued(st: SimState): boolean {
  return st.entities.some((e) => (e.flags & Flag.Pursuing) !== 0);
}
