import { shapeVars, type Action, type GameSpec, type Rule } from "@gen/spec";
import type { Ctx } from "./context";
import { flagUses } from "./dialogue";
import { usedEnemies } from "./structure";
import { forEachActionList } from "./view";

const HAZARDS = new Set(["spikes", "saw", "flame_jet", "crusher", "laser_gate", "moving_platform", "falling_platform", "bounce_pad"]);

export function checkRules(ctx: Ctx): void {
  const { spec, ix } = ctx;
  const flagsSet = new Set(flagUses(spec).sets.map((s) => s.flag));
  const varsSet = new Set<string>(shapeVars(spec));
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "set_var" || a.do === "add_var") varsSet.add(a.ref); }));
  const enemies = usedEnemies(spec);

  spec.rules.forEach((r, ri) => {
    const rp = `rules[${ri}]`;
    const impossible = (why: string, hint: string) => ctx.add("rule.trigger_impossible", `${rp}.on`, `Rule ${r.id} can never fire: ${why}.`, hint);
    switch (r.on) {
      case "boss_phase": {
        const b = ix.bosses.get(r.ref);
        if (b && (r.n < 1 || r.n > b.phases.length)) impossible(`boss ${r.ref} has ${b.phases.length} phases, not phase ${r.n}`, `Set n between 1 and ${b.phases.length}.`);
        break;
      }
      case "quest_stage": {
        const q = ix.quests.get(r.ref);
        if (q && (r.n < 1 || r.n > q.stages.length)) impossible(`quest ${r.ref} has ${q.stages.length} stages, not stage ${r.n}`, `Set n between 1 and ${q.stages.length}.`);
        break;
      }
      case "wave_cleared":
        if (!spec.regions.some((x) => x.waves && x.beats.some((b) => b.beat === "waves"))) impossible("no region has waves", "Add a waves beat and settings to a region, or use another trigger.");
        else if (r.n > Math.max(...spec.regions.map((x) => x.waves?.count ?? 0))) impossible(`no region has ${r.n} waves`, "Lower n.");
        break;
      case "flag_set":
        if (r.ref && !flagsSet.has(r.ref)) impossible(`nothing sets flag ${r.ref}`, `Set flag ${r.ref} somewhere, or trigger on something else.`);
        break;
      case "var_reached":
        if (r.ref && !varsSet.has(r.ref)) impossible(`nothing sets or adds to variable ${r.ref}`, `Add a set_var or add_var action for ${r.ref}.`);
        break;
      case "scarred":
        if (r.ref && !hasAction(spec, "scar", r.ref)) impossible(`nothing causes the lasting change ${r.ref}`, `Add a scar action for ${r.ref}.`);
        break;
      case "power_used":
        if (!spec.signature || spec.open) impossible("the game has no signature power", "Trigger on something the player does in this game.");
        break;
      case "regard_reached":
        if (r.n < -3 || r.n > 3) impossible(`regard ${r.n} is out of -3..3`, "Set n between -3 and 3.");
        break;
      case "interact": {
        const o = ix.objects.get(r.ref);
        if (o && HAZARDS.has(o.type)) impossible(`${r.ref} is a ${o.type}, which the player cannot use`, "Trigger on a switch, altar, torch or sign.");
        break;
      }
      case "enemy_defeated":
        if (r.ref && ix.enemies.has(r.ref) && !enemies.has(r.ref)) impossible(`enemy ${r.ref} never appears`, `Add ${r.ref} to a region's enemy mix.`);
        break;
      case "timer":
        if (r.n <= 0) impossible("a timer needs n > 0 seconds", "Set n to the interval in seconds.");
        break;
      case "at_time":
        if (r.n < 0) impossible("at_time needs n ≥ 0", "Set n to the second it fires at.");
        else if (spec.lose.timeLimit > 0 && r.n >= spec.lose.timeLimit) impossible(`the game's ${spec.lose.timeLimit}s time limit ends play first`, "Lower n below the time limit.");
        break;
      case "player_hp_below":
        if (r.n <= 0 || r.n > 100) impossible(`health percent ${r.n} is out of 1..100`, "Set n between 1 and 100.");
        break;
      case "dialogue_ended":
        if (ix.dialogues.has(r.ref) && !spec.npcs.some((n) => n.dialogue === r.ref) && !hasAction(spec, "start_dialogue", r.ref)) {
          impossible(`dialogue ${r.ref} is never opened`, `Give an NPC dialogue "${r.ref}".`);
        }
        break;
      default: break;
    }

    if (r.on === "game_start" && r.do.some((a) => a.do === "win" || a.do === "lose")) {
      const which = r.do.find((a) => a.do === "win" || a.do === "lose")!.do;
      ctx.add("rule.win_at_start", `${rp}.do`, `Rule ${r.id} ends the game (${which}) as soon as play begins.`, `Trigger it on the event that should end the game instead of game_start.`);
    }

    for (let a = 0; a < r.if.length; a++) for (let b = a + 1; b < r.if.length; b++) {
      const x = r.if[a]!, y = r.if[b]!;
      if (x.test === y.test && x.ref === y.ref && (x.test === "flag" || x.test === "has_ability") && (x.op === "not") !== (y.op === "not")) {
        ctx.add("rule.contradiction", `${rp}.if[${b}]`, `Rule ${r.id} requires ${x.test} ${x.ref} both set and not set, so it never fires.`, `Remove one of the two conditions.`);
      }
    }
  });

  checkLoops(ctx);
}

const hasAction = (spec: GameSpec, d: string, ref: string) => {
  let found = false;
  forEachActionList(spec, (arr) => { if (arr.some((a) => a.do === d && a.ref === ref)) found = true; });
  return found;
};

function raised(actions: Action[]): string[] {
  const out: string[] = [];
  for (const a of actions) {
    switch (a.do) {
      case "set_flag": out.push(`flag_set:${a.ref}`); break;
      case "give_item": case "spawn_item": out.push(`item_collected:${a.ref}`); break;
      case "start_quest": out.push(`quest_started:${a.ref}`); break;
      case "advance_quest": out.push(`quest_stage:${a.ref}`, `quest_done:${a.ref}`); break;
      case "scar": out.push(`scarred:${a.ref}`); break;
      case "teleport": out.push(`enter_region:${a.ref}`); break;
      case "start_dialogue": out.push(`dialogue_ended:${a.ref}`); break;
      case "set_var": case "add_var": out.push(`var_reached:${a.ref}`); break;
      default: break;
    }
  }
  return out;
}

function checkLoops(ctx: Ctx): void {
  const rules = ctx.spec.rules;
  const repeat = rules.map((r, i) => [r, i] as const).filter(([r]) => !r.once);
  const matches = (r: Rule, sig: string) => sig === `${r.on}:${r.ref}`;
  const edges = new Map<number, number[]>();
  for (const [r, i] of repeat) {
    const sigs = raised(r.do);
    edges.set(i, repeat.filter(([s]) => sigs.some((g) => matches(s, g))).map(([, j]) => j));
  }
  const reported = new Set<number>();
  for (const [, start] of repeat) {
    const stack: number[][] = [[start]];
    const seen = new Set<number>();
    while (stack.length) {
      const pathIdx = stack.pop()!;
      const cur = pathIdx[pathIdx.length - 1]!;
      for (const nx of edges.get(cur) ?? []) {
        if (nx === start) {
          if (!pathIdx.some((p) => reported.has(p))) {
            pathIdx.forEach((p) => reported.add(p));
            const names = [...pathIdx, start].map((p) => rules[p]!.id);
            ctx.add("rule.loop", `rules[${start}]`, `Repeatable rules re-trigger each other forever: ${names.join(" → ")}.`,
              `Set once: true on ${rules[start]!.id}, or guard it with a condition its own actions make false.`);
          }
          continue;
        }
        if (!seen.has(nx)) { seen.add(nx); stack.push([...pathIdx, nx]); }
      }
    }
  }
}
