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

/** Object types an activate objective can use. */
export const ACTIVATABLE = new Set(["switch", "pressure_plate", "torch", "altar", "pylon", "checkpoint", "campfire", "chest", "sign", "portal", "push_block", "breakable", "door"]);
export const SURVIVE_MIN = 5;
export const SURVIVE_MAX = 1800;

export function questStarted(spec: GameSpec): Set<string> {
  const started = new Set<string>();
  for (const q of spec.quests) { if (q.auto) started.add(q.id); if (q.next) started.add(q.next); }
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "start_quest") started.add(a.ref); }));
  return started;
}

export function checkQuests(ctx: Ctx): void {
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
        const usable = targets.filter((x) => (o.type === "defend" ? true : ACTIVATABLE.has(x.type)));
        if (targets.length && !usable.length) {
          ctx.add("quest.activate_invalid", `${path}.ref`, `Quest ${q.id} asks to activate ${o.ref}, but it is a ${targets[0]!.type}, which cannot be used.`,
            `Point it at a switch, torch, altar or pylon.`, sev(q.main));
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
        const limit = spec.lose.timeLimit;
        if (o.n < SURVIVE_MIN || o.n > SURVIVE_MAX) {
          ctx.add("quest.survive_time", `${path}.n`, `Quest ${q.id} asks to survive ${o.n} seconds; keep it between ${SURVIVE_MIN} and ${SURVIVE_MAX}.`, `Pick a time that fits the pacing, e.g. 60.`);
        } else if (limit > 0 && o.n > limit) {
          ctx.add("quest.survive_time", `${path}.n`, `Quest ${q.id} asks to survive ${o.n} seconds, longer than the ${limit}s time limit.`, `Lower n below the time limit.`, "error");
        }
        break;
      }
      case "collect": case "deliver": {
        const supply = staticSupply(spec, o.ref);
        if (supply.sources === 0) {
          ctx.add("quest.item_unobtainable", `${path}.ref`, `Quest ${q.id} needs ${o.n} × ${o.ref}, but nothing gives the player ${o.ref}.`,
            `Place ${o.ref} in treasure beats, drops or give_item actions.`, sev(q.main));
        } else if (!supply.renewable && supply.finite < o.n) {
          ctx.add("quest.item_unobtainable", `${path}.n`, `Quest ${q.id} needs ${o.n} × ${o.ref}, but only ${supply.finite} can ever be obtained.`,
            `Add more ${o.ref} sources (treasure or secret beats, drops) or lower n to ${supply.finite}.`, sev(q.main));
        }
        if (o.type === "deliver" && o.to && ix.objects.has(o.to) && !ix.npcs.has(o.to)) {
          const t = ix.objects.get(o.to)!;
          if (t.type !== "altar" && !ACTIVATABLE.has(t.type)) {
            ctx.add("quest.activate_invalid", `${path}.to`, `Quest ${q.id} delivers to ${o.to}, a ${t.type}, which cannot receive items.`, `Deliver to an NPC or an altar.`, sev(q.main));
          }
        }
        break;
      }
      default: break;
    }
  }));
}

/** Count what can ever be had of an item without playing: finite copies and whether any source repeats. */
export function staticSupply(spec: GameSpec, item: string): { sources: number; finite: number; renewable: boolean } {
  let sources = 0;
  let finite = 0;
  let renewable = false;
  const bump = (n: number) => { sources++; finite += n; };
  for (const it of spec.player.items) if (it.item === item) bump(it.n);
  for (const r of spec.regions) for (const b of r.beats) if ((b.beat === "treasure" || b.beat === "secret") && b.ref === item) bump(1);
  for (const o of spec.objects) if (o.item === item) bump(1);
  for (const b of spec.bosses) for (const d of b.drops) if (d.item === item && d.chance > 0) bump(1);
  const used = usedEnemies(spec);
  for (const e of spec.enemies) for (const d of e.drops) if (d.item === item && d.chance > 0 && used.has(e.id)) { sources++; renewable = true; }
  for (const n of spec.npcs) for (const s of n.shop) if (s.item === item) { sources++; renewable = true; }
  forEachActionList(spec, (arr, path) => (arr as { do: string; ref: string; n?: number }[]).forEach((a) => {
    if ((a.do === "give_item" || a.do === "spawn_item") && a.ref === item) {
      const repeat = path.startsWith("rules[") && spec.rules[Number(/rules\[(\d+)\]/.exec(path)![1])]!.once === false;
      bump(Math.max(1, a.n ?? 1));
      if (repeat || path.startsWith("dialogues[")) renewable = renewable || repeat;
    }
  }));
  for (const b of spec.behaviors) for (const s of b.states) for (const st of [...s.enter, ...s.tick]) if (st.do === "give_item" && st.ref === item) { sources++; renewable = true; }
  return { sources, finite, renewable };
}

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
