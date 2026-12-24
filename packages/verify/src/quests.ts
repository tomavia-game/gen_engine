/**
 * Static quest checks: starters, the main chain, and objectives that can be
 * judged without the search (the search reports stages that stall).
 */
import type { GameSpec, Severity } from "@gen/spec";
import type { Ctx } from "./context";
import { usedEnemies } from "./structure";
import { flagUses } from "./dialogue";
import { forEachActionList } from "./view";
import { objectiveTargets } from "./solver/search";
import { staticSupply, scatteredItems } from "./supply";
import { buildModel } from "./solver/model";
import { keysAsked } from "./gifts";
import { waveRegionsOf } from "./waves";

/** Object types an activate objective can use. */
export const ACTIVATABLE = new Set(["switch", "pressure_plate", "torch", "altar", "pylon", "checkpoint", "campfire", "chest", "sign", "portal", "push_block", "breakable", "door"]);
export const SURVIVE_MIN = 5;
export const SURVIVE_MAX = 1800;

export function questStarted(spec: GameSpec): Set<string> {
  const started = new Set<string>();
  for (const q of spec.quests) { if (q.auto) started.add(q.id); if (q.next) started.add(q.next); }
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "start_quest") started.add(a.ref); }));
  // Open worlds: a mission is offered by its giver (whether it ever is, is the open-world pass's finding).
  if (spec.open) for (const q of spec.quests) if (q.mission) started.add(q.id);
  return started;
}

/**
 * Count requirements the spec alone settles: an items gate, or the key gates of
 * one key, needing more copies than every source could ever provide. Items the
 * generator scatters, and renewable ones, are left to the world stage.
 */
export function checkCounts(ctx: Ctx): void {
  const spec = ctx.spec;
  const scattered = scatteredItems(spec);
  const model = buildModel(spec);
  for (const g of model.gates.values()) {
    if (g.gate.kind !== "items" || !ctx.ix.items.has(g.gate.ref)) continue;
    const sup = staticSupply(spec, g.gate.ref, scattered);
    if (sup.renewable || sup.scatter || sup.finite >= g.gate.n) continue;
    ctx.add("item.count_short", `${g.path}.n`,
      `The ${g.label} needs ${g.gate.n} × ${g.gate.ref}, but every source in the spec together gives only ${sup.finite}.`,
      `Add ${g.gate.n - sup.finite} treasure beats with ref "${g.gate.ref}" (one chest each) before this gate, or lower n to ${sup.finite}.`);
  }
  for (const item of model.keyGates.keys()) {
    const gates = keysAsked(model, item);
    if (!ctx.ix.items.has(item)) continue;
    const sup = staticSupply(spec, item, scattered);
    if (sup.renewable || sup.scatter || sup.finite >= gates.length) continue;
    const ii = spec.items.findIndex((i) => i.id === item);
    ctx.add("item.count_short", `items[${ii}]`,
      `${gates.length} key gates each use up a ${item}, but every source in the spec together gives only ${sup.finite}.`,
      `Add ${gates.length - sup.finite} treasure beats with ref "${item}", or have those gates share one door.`);
  }
}

export function checkQuests(ctx: Ctx): void {
  checkCounts(ctx);
  const { spec, ix } = ctx;
  const started = questStarted(spec);
  const sev = (main: boolean): Severity => (main ? "error" : "warn");

  spec.quests.forEach((q, qi) => {
    if (!started.has(q.id)) {
      ctx.add("quest.never_started", `quests[${qi}]`, `Quest ${q.id} is not auto and nothing starts it.`,
        `Set auto: true, or add { do: "start_quest", ref: "${q.id}" } to a dialogue node, rule or another quest's rewards.`, sev(q.main));
    }
  });

  // next links must not loop.
  for (const q of spec.quests) {
    const chain = [q.id];
    let cur = q.next ? ix.quests.get(q.next) : undefined;
    while (cur) {
      if (chain.includes(cur.id)) {
        if (cur.id === q.id) {
          ctx.add("quest.next_cycle", `quests[${spec.quests.indexOf(q)}].next`, `Quest next links loop: ${[...chain, cur.id].join(" → ")}.`,
            `Clear the next field of the last quest in the loop.`);
        }
        break;
      }
      chain.push(cur.id);
      cur = cur.next ? ix.quests.get(cur.next) : undefined;
    }
  }

  if (spec.win.kind === "quest") checkMainChain(ctx);

  const enemies = usedEnemies(spec);
  const scattered = scatteredItems(spec);
  const choiceFlags = new Set(flagUses(spec).sets.filter((s) => s.byChoice).map((s) => s.flag));
  const anyFlags = new Set(flagUses(spec).sets.map((s) => s.flag));
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    const o = st.objective;
    const path = `quests[${qi}].stages[${si}].objective`;
    switch (o.type) {
      case "defeat":
        if (ix.enemies.has(o.ref) && !enemies.has(o.ref)) {
          ctx.add("quest.enemy_absent", `${path}.ref`, `Quest ${q.id} asks to defeat ${o.ref}, but ${o.ref} appears in no region, minion slot or spawn.`,
            `Add ${o.ref} to the enemy mix of a region on the way, or spawn it with a rule.`, sev(q.main));
        }
        if (ix.bosses.has(o.ref) && !spec.regions.some((r) => r.boss === o.ref)) {
          ctx.add("quest.enemy_absent", `${path}.ref`, `Quest ${q.id} asks to defeat boss ${o.ref}, which no region places.`,
            `Set boss: "${o.ref}" on the region where it is fought.`, sev(q.main));
        }
        if (o.n > 1 && ix.bosses.has(o.ref)) {
          ctx.add("quest.enemy_absent", `${path}.n`, `Quest ${q.id} asks to defeat boss ${o.ref} ${o.n} times; a boss is fought once.`, `Set n to 1.`, sev(q.main));
        }
        break;
      case "clear": {
        const r = ix.regions.get(o.ref);
        if (r && r.enemies.length === 0) {
          ctx.add("quest.clear_no_enemies", `${path}.ref`, `Quest ${q.id} asks to clear ${o.ref}, which has no enemies.`,
            `Give ${o.ref} an enemy mix or use a reach objective.`, sev(q.main));
        }
        break;
      }
      case "activate": case "defend": {
        const targets = spec.objects.filter((x) => objectiveTargets(o, x.id));
        // A written pylon is a defend target: the player cannot hit it, so it is never "used" (only a boss's own shield pylons break).
        const usable = targets.filter((x) => (o.type === "defend" ? true : ACTIVATABLE.has(x.type) && x.type !== "pylon"));
        if (targets.length && !usable.length) {
          ctx.add("quest.activate_invalid", `${path}.ref`, `Quest ${q.id} asks to activate ${o.ref}, but it is a ${targets[0]!.type}, which cannot be used.`,
            `Point it at a switch, torch or altar.`, sev(q.main));
        } else if (o.type === "activate" && !ix.objects.has(o.ref) && usable.length < o.n) {
          ctx.add("quest.activate_invalid", `${path}.n`, `Quest ${q.id} asks to activate ${o.n} objects matching "${o.ref}", but only ${usable.length} exist.`,
            `Add more objects with ids starting "${o.ref}" or lower n.`, sev(q.main));
        }
        break;
      }
      case "choice":
        if (o.ref && !choiceFlags.has(o.ref)) {
          ctx.add("quest.choice_flag_unset", `${path}.ref`,
            anyFlags.has(o.ref) ? `Quest ${q.id} waits on choice flag ${o.ref}, which is set but not by a dialogue choice.` : `Quest ${q.id} waits on choice flag ${o.ref}, which nothing sets.`,
            `Add { do: "set_flag", ref: "${o.ref}" } to a dialogue choice's do list.`, anyFlags.has(o.ref) ? "warn" : sev(q.main));
        }
        break;
      case "survive": {
        // With waves, n counts waves, not seconds (checked in waves.ts).
        if (!spec.open && waveRegionsOf(spec).length) break;
        const limit = spec.lose.timeLimit;
        if (o.n < SURVIVE_MIN || o.n > SURVIVE_MAX) {
          ctx.add("quest.survive_time", `${path}.n`, `Quest ${q.id} asks to survive ${o.n} seconds; keep it between ${SURVIVE_MIN} and ${SURVIVE_MAX}.`, `Pick a time that fits the pacing, e.g. 60.`);
        } else if (limit > 0 && o.n > limit) {
          ctx.add("quest.survive_time", `${path}.n`, `Quest ${q.id} asks to survive ${o.n} seconds, longer than the ${limit}s time limit.`, `Lower n below the time limit.`, "error");
        }
        break;
      }
      case "collect": case "deliver": {
        const supply = staticSupply(spec, o.ref, scattered);
        if (supply.sources === 0) {
          ctx.add("quest.item_unobtainable", `${path}.ref`, `Quest ${q.id} needs ${o.n} × ${o.ref}, but nothing gives the player ${o.ref}.`,
            `Place ${o.ref} in treasure beats (one chest each), drops or give_item actions.`, sev(q.main));
        } else if (!supply.renewable && supply.finite < o.n) {
          // Scattered items may still be numerous enough; the world stage counts the built world and decides.
          ctx.add("quest.item_unobtainable", `${path}.n`,
            `Quest ${q.id} needs ${o.n} × ${o.ref}, but the spec guarantees only ${supply.finite}${supply.scatter ? " (the generator scatters more at random; the world check counts them)" : ""}.`,
            `Add ${o.n - supply.finite} more treasure beats with ref "${o.ref}", or lower n to ${supply.finite}.`, supply.scatter ? "warn" : sev(q.main));
        }
        if (o.type === "deliver" && o.to && ix.objects.has(o.to) && !ix.npcs.has(o.to)) {
          const t = ix.objects.get(o.to)!;
          // Only people and altars take items in the sim (tryDeliver); a door or a switch never finishes the stage.
          if (t.type !== "altar") {
            ctx.add("quest.activate_invalid", `${path}.to`, `Quest ${q.id} delivers to ${o.to}, a ${t.type}, which cannot receive items.`, `Deliver to an NPC or an altar.`, sev(q.main));
          }
        }
        break;
      }
      default: break;
    }
  }));
}

export { staticSupply } from "./supply";

function checkMainChain(ctx: Ctx): void {
  const { spec, ix } = ctx;
  const winQ = ix.quests.get(spec.win.ref);
  const wi = spec.quests.findIndex((q) => q.id === spec.win.ref);
  if (winQ && !winQ.main) {
    ctx.add("win.not_main", "win.ref", `The win quest ${winQ.id} is not marked main.`, `Set main: true on quest ${winQ.id}.`);
  }
  const mains = spec.quests.filter((q) => q.main);
  if (!mains.length) {
    ctx.add("quest.main_chain", "quests", `The win condition is a quest, but no quest is marked main.`, `Mark the quests on the path to the win as main.`);
    return;
  }
  // Open-world missions chain by their requirements, not by next (checked in open/missions.ts).
  if (spec.open && mains.every((q) => q.mission)) return;
  const targets = new Set(mains.map((q) => q.next).filter(Boolean));
  const heads = mains.filter((q) => !targets.has(q.id));
  if (heads.length !== 1) {
    ctx.add("quest.main_chain", "quests",
      heads.length ? `Main quests form ${heads.length} separate chains (starting at ${heads.map((h) => h.id).join(", ")}); there must be exactly one.`
        : `Main quests only form loops; there is no first main quest.`,
      `Link main quests with next so they form one chain ending at ${spec.win.ref}, or unmark side quests as main.`);
    return;
  }
  const chain: string[] = [];
  for (let cur: typeof heads[number] | undefined = heads[0]; cur && !chain.includes(cur.id); cur = cur.next ? ix.quests.get(cur.next) : undefined) chain.push(cur.id);
  const stray = mains.filter((q) => !chain.includes(q.id));
  if (stray.length) {
    ctx.add("quest.main_chain", "quests", `Main quests ${stray.map((q) => q.id).join(", ")} are not on the chain ${chain.join(" → ")}.`,
      `Link them into the chain with next, or unmark them as main.`);
  }
  if (winQ && chain.length && chain[chain.length - 1] !== winQ.id) {
    ctx.add("quest.main_chain", `quests[${wi}]`,
      chain.includes(winQ.id) ? `The main chain continues past the win quest ${winQ.id} (${chain.join(" → ")}).` : `The win quest ${winQ.id} is not on the main chain ${chain.join(" → ")}.`,
      `Make ${winQ.id} the last quest of the main chain.`);
  }
}
