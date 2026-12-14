/**
 * Mission checks that need no search (docs/OPENWORLD.md, "Static checks"): a giver or
 * place for each mission, requirements without loops, one finale, stage refs that suit
 * the objective type, timers only where there is a route to time, and fail conditions
 * that can happen. Whether a mission is ever offered is reported after the search
 * (progress.ts publishes it; see index.ts).
 */
import { openTables, type GameSpec, type Quest, type QuestStage, type Severity } from "@gen/spec";
import type { Ctx } from "../context";
import { usedEnemies } from "../structure";
import { forEachActionList } from "../view";

/** Objectives with a route the stage timer is computed from (missionTimer: route length and speed). */
export const ROUTE_OBJECTIVES = new Set(["race", "drive", "reach", "deliver", "steal", "escort", "chase", "destroy"]);

const sev = (q: Quest): Severity => (q.main || q.mission?.kind === "story" || q.mission?.kind === "finale" ? "error" : "warn");

export function checkMissions(ctx: Ctx): void {
  const spec = ctx.spec;
  const missions = spec.quests.map((q, i) => ({ q, i })).filter((x) => x.q.mission);

  for (const { q, i } of missions) {
    const m = q.mission!;
    if (!m.giver && !m.at) {
      ctx.add("open.mission_place", `quests[${i}].mission.giver`, `Mission ${q.id} names no giver and no place, so it is never offered on the map.`,
        `Set giver to the NPC who offers "${q.title}", or at to the landmark where it starts (a race line, a notice board).`, sev(q));
    }
  }

  checkCycles(ctx);

  const finales = missions.filter((x) => x.q.mission!.kind === "finale");
  if (missions.length && finales.length !== 1) {
    ctx.add("open.finale", finales.length ? `quests[${finales[1]!.i}].mission.kind` : "quests",
      finales.length ? `There are ${finales.length} finale missions (${finales.map((x) => x.q.id).join(", ")}); an open world ends in one.`
        : `No mission is the finale; the last story mission should be kind "finale".`,
      finales.length ? `Keep kind "finale" on the mission that wins the game and make the others "story".` : `Set mission.kind to "finale" on the mission that wins the game.`);
  } else if (finales.length === 1 && !finales[0]!.q.main) {
    ctx.add("open.finale", `quests[${finales[0]!.i}].main`, `The finale ${finales[0]!.q.id} is not on the main chain.`, `Set main: true on ${finales[0]!.q.id}.`, "warn");
  }
  if (finales.length === 1) checkWinIsFinale(ctx, finales[0]!.q);

  const enemies = usedEnemies(spec);
  const hotwire = canHotwire(spec);
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    checkStage(ctx, q, qi, st, si, enemies, hotwire);
  }));
}

function checkCycles(ctx: Ctx): void {
  const spec = ctx.spec;
  const req = new Map<string, string[]>();
  for (const q of spec.quests) if (q.mission) req.set(q.id, q.mission.requires.filter((g) => g.kind === "quest").map((g) => g.ref));
  const state = new Map<string, 0 | 1 | 2>();
  const reported = new Set<string>();
  const visit = (id: string, stack: string[]): void => {
    const st = state.get(id);
    if (st === 2) return;
    if (st === 1) {
      const loop = [...stack.slice(stack.indexOf(id)), id];
      const key = [...loop].sort().join(",");
      if (reported.has(key)) return;
      reported.add(key);
      const last = loop[loop.length - 2]!;
      const qi = spec.quests.findIndex((q) => q.id === last);
      const gi = spec.quests[qi]!.mission!.requires.findIndex((g) => g.kind === "quest" && g.ref === id);
      ctx.add("open.mission_cycle", `quests[${qi}].mission.requires[${gi}]`, `Mission requirements loop: ${loop.join(" needs ")}... none of them can ever be offered.`,
        `Remove the requirement of ${last} on ${id}, so the chain has a first mission.`);
      return;
    }
    state.set(id, 1);
    for (const next of req.get(id) ?? []) if (req.has(next)) visit(next, [...stack, id]);
    state.set(id, 2);
  };
  for (const id of req.keys()) visit(id, []);
}

/** The player can take vehicles they do not own: the start ability, an ability item or a grant. */
export function canHotwire(spec: GameSpec): boolean {
  if (spec.player.abilities.includes("hotwire")) return true;
  if (spec.items.some((i) => i.kind === "ability" && i.ref === "hotwire")) return true;
  let granted = false;
  forEachActionList(spec, (arr) => { if (arr.some((a) => a.do === "grant_ability" && a.ref === "hotwire")) granted = true; });
  return granted;
}

function checkStage(ctx: Ctx, q: Quest, qi: number, st: QuestStage, si: number, enemies: Set<string>, hotwire: boolean): void {
  const spec = ctx.spec;
  const t = openTables(spec);
  const o = st.objective;
  const p = `quests[${qi}].stages[${si}]`;
  const begin = st.begin ?? [];
  const spawnsVehicle = (id: string) => begin.some((a) => (a.do === "spawn_vehicle" || a.do === "give_vehicle") && (a.ref === id || t.vehicles.find((v) => v.id === a.ref)?.kind === id));
  const vehicle = t.vehicles.find((v) => v.id === o.ref);
  const ambient = (ref: string) => t.vehicles.some((v) => (v.id === ref || v.kind === ref) && v.traffic > 0);
  const bad = (field: string, message: string, hint: string) => ctx.add("open.stage_invalid", `${p}.${field}`, message, hint, sev(q));
  const wanted = (spec.factions ?? []).some((f) => f.id === spec.open?.wanted.faction && f.kind === "law");

  switch (o.type) {
    case "escape":
      if (!o.ref && !wanted) bad("objective", `Stage ${si + 1} of ${q.id} asks to lose the wanted level, but the game has no wanted system (open.wanted.faction names no law faction).`,
        `Set open.wanted.faction to a law faction, or set ref to the faction whose members the player must get away from.`);
      break;
    case "chase":
      if (vehicle && !spawnsVehicle(o.ref)) bad("begin", `Stage ${si + 1} of ${q.id} chases ${o.ref}, but its begin actions do not spawn it.`,
        `Add { do: "spawn_vehicle", ref: "${o.ref}", at: "<landmark>", text: "<driver enemy id>" } to this stage's begin.`);
      if (!vehicle && o.ref && !enemies.has(o.ref) && !begin.some((a) => a.do === "spawn_enemy" && a.ref === o.ref)) {
        bad("begin", `Stage ${si + 1} of ${q.id} chases enemy ${o.ref}, which nothing spawns.`, `Add { do: "spawn_enemy", ref: "${o.ref}", at: "<landmark>" } to this stage's begin.`);
      }
      break;
    case "steal":
      if (!spawnsVehicle(o.ref) && !ambient(o.ref)) bad("objective.ref", `Stage ${si + 1} of ${q.id} asks to steal ${o.ref}, but no begin action spawns one and none drives in traffic or stands parked.`,
        `Add { do: "spawn_vehicle", ref: "${o.ref}", at: "<landmark>" } to this stage's begin.`);
      else if (!hotwire && !begin.some((a) => a.do === "give_vehicle")) bad("objective.ref", `Stage ${si + 1} of ${q.id} asks to steal ${o.ref}, but the player can never hotwire a vehicle they do not own.`,
        `Add "hotwire" to player.abilities, or give the vehicle with give_vehicle instead.`);
      break;
    case "destroy": {
      if (t.vehicles.some((v) => v.id === o.ref)) {
        if (!spawnsVehicle(o.ref) && !ambient(o.ref)) bad("objective.ref", `Stage ${si + 1} of ${q.id} asks to destroy ${o.ref}, but no begin action spawns one and none drives in traffic.`,
          `Add { do: "spawn_vehicle", ref: "${o.ref}", at: "<landmark>" } to this stage's begin.`);
        break;
      }
      const targets = spec.objects.filter((x) => x.id === o.ref || x.id.startsWith(o.ref));
      if (targets.length && targets.length < o.n) bad("objective.n", `Stage ${si + 1} of ${q.id} asks to destroy ${o.n} × ${o.ref}, but only ${targets.length} objects match.`,
        `Lower n to ${targets.length}, or add objects whose ids start with "${o.ref}".`);
      break;
    }
    case "gather":
      if (o.ref && !t.blocks.some((b) => b.abundance > 0 && b.drops.some((d) => d.item === o.ref))) {
        bad("objective.ref", `Stage ${si + 1} of ${q.id} asks to gather ${o.ref}, but no natural block drops it (gather counts what is mined or harvested).`,
          `Add ${o.ref} to the drops of a block with abundance above 0, or use a collect objective.`);
      }
      break;
    case "craft":
      if (o.ref && !t.recipes.some((r) => r.item === o.ref)) bad("objective.ref", `Stage ${si + 1} of ${q.id} asks to craft ${o.ref}, but no recipe makes it.`,
        `Add a recipe whose item is ${o.ref}, or use a collect objective.`);
      break;
    case "build": {
      const b = t.blocks.find((x) => x.id === o.ref);
      if (b && !b.item) bad("objective.ref", `Stage ${si + 1} of ${q.id} asks to place ${o.ref}, but no item places that block.`,
        `Set blocks.${o.ref}.item to a block item that places it.`);
      if (!o.ref && !t.blocks.some((x) => x.item && (x.kind === "built" || x.kind === "light" || x.kind === "station"))) {
        bad("objective.ref", `Stage ${si + 1} of ${q.id} asks to build, but no built block can be placed.`, `Name the block to place in ref.`);
      }
      break;
    }
    case "drive":
      if (o.ref && !t.vehicles.some((v) => v.kind === o.ref)) bad("objective.ref", `Stage ${si + 1} of ${q.id} needs a ${o.ref}, but the game has no vehicle of that kind.`,
        `Clear ref (any vehicle), or add a vehicle of kind ${o.ref}.`);
      break;
    case "race":
      if (o.ref && o.ref === o.to) bad("objective.to", `Stage ${si + 1} of ${q.id} races from ${o.ref} to itself.`, `Set to the finish landmark.`);
      break;
    default: break;
  }

  for (const a of begin) {
    if ((a.do === "add_wanted" || a.do === "clear_wanted") && !wanted) {
      bad("begin", `Stage ${si + 1} of ${q.id} raises the wanted level, but the game has no wanted system.`, `Set open.wanted.faction to a law faction, or remove the ${a.do} action.`);
    }
  }

  if (st.timer && !ROUTE_OBJECTIVES.has(o.type)) {
    ctx.add("open.timer_not_route", `${p}.timer`, `Stage ${si + 1} of ${q.id} has a timer, but a ${o.type} objective has no route to time it by.`,
      `Remove the timer (set 0); timers suit ${[...ROUTE_OBJECTIVES].join(", ")}.`);
  }
  checkFails(ctx, q, st, p, si, spawnsVehicle, wanted);
}

function checkFails(ctx: Ctx, q: Quest, st: QuestStage, p: string, si: number, spawnsVehicle: (id: string) => boolean, wanted: boolean): void {
  const spec = ctx.spec;
  const o = st.objective;
  const vehicleStage = ["drive", "race", "steal"].includes(o.type) || (st.begin ?? []).some((a) => a.do === "give_vehicle");
  const crew = new Set((spec.factions ?? []).filter((f) => f.kind === "crew").map((f) => f.id));
  st.fail?.forEach((f, fi) => {
    const fp = `${p}.fail[${fi}]`;
    const bad = (field: string, message: string, hint: string) => ctx.add("open.fail_invalid", `${fp}.${field}`, message, hint);
    switch (f.kind) {
      case "time_out":
        if (!st.timer) bad("kind", `Stage ${si + 1} of ${q.id} fails on time_out but has no timer.`, `Set a timer tier (1 generous to 5 tight) on the stage, or remove this fail condition.`);
        break;
      case "npc_dies": {
        const escort = o.type === "escort" && o.ref === f.ref;
        const n = spec.npcs.find((x) => x.id === f.ref);
        const ally = !!n?.faction && crew.has(n.faction);
        if (n && !escort && !ally) bad("ref", `Stage ${si + 1} of ${q.id} fails if ${f.ref} dies, but ${f.ref} is neither this stage's escort nor an ally.`,
          `Name the escorted NPC (${o.type === "escort" ? o.ref : "use an escort objective"}), or put ${f.ref} in a crew faction.`);
        break;
      }
      case "target_escapes":
        if (o.type !== "chase") bad("kind", `Stage ${si + 1} of ${q.id} fails if the target escapes, but it is a ${o.type} stage with no fleeing target.`, `Use target_escapes only on chase stages.`);
        else if (f.ref && f.ref !== o.ref) bad("ref", `Stage ${si + 1} of ${q.id} fails if ${f.ref} escapes, but the chased target is ${o.ref}.`, `Set ref to "${o.ref}" or leave it empty.`);
        break;
      case "vehicle_wrecked":
        if (!f.ref && !vehicleStage && !(st.begin ?? []).some((a) => a.do === "spawn_vehicle")) {
          bad("ref", `Stage ${si + 1} of ${q.id} fails if the mission's vehicle is wrecked, but the stage has no mission vehicle.`, `Name the vehicle in ref, or remove this fail condition.`);
        } else if (f.ref && !(o.type === "steal" && o.ref === f.ref) && !spawnsVehicle(f.ref) && spec.open?.startVehicle !== f.ref
          && !(o.type === "chase" && o.ref === f.ref)) {
          bad("ref", `Stage ${si + 1} of ${q.id} fails if ${f.ref} is wrecked, but this stage neither spawns, gives nor targets ${f.ref}.`,
            `Name the stage's own vehicle, or spawn ${f.ref} in this stage's begin actions.`);
        }
        break;
      case "wanted":
        if (!wanted) bad("kind", `Stage ${si + 1} of ${q.id} fails on the wanted level, but the game has no wanted system.`, `Set open.wanted.faction to a law faction, or remove this fail condition.`);
        else if (f.n < 1 || f.n > (spec.open?.wanted.max ?? 5)) bad("n", `Stage ${si + 1} of ${q.id} fails at ${f.n} stars; the wanted level runs 1 to ${spec.open?.wanted.max ?? 5}.`, `Set n between 1 and ${spec.open?.wanted.max ?? 5}.`);
        break;
      case "left_vehicle":
        if (!vehicleStage) bad("kind", `Stage ${si + 1} of ${q.id} fails when the player leaves the mission's vehicle, but the stage has none.`, `Use left_vehicle on drive, race or steal stages, or give a vehicle in begin.`);
        break;
      default: break;
    }
  });
}

/**
 * Why an open world's win condition does not agree with its finale, or "" when it does. They agree when
 * finishing the finale is what wins: the win is the finale quest itself, or the boss the finale's last
 * stage defeats, or a flag only the finale's last stage or rewards set. Anything else either leaves the
 * player in a finished story that never ends (a boss the finale does not fight) or lets the game be won
 * around the story (a flag a lever sets, a boss in an open place).
 */
export function winDisagrees(spec: GameSpec, finale: Quest): string {
  const w = spec.win;
  const last = finale.stages[finale.stages.length - 1];
  switch (w.kind) {
    case "quest":
      if (w.ref && w.ref !== finale.id) return `the win is quest ${w.ref}, not the finale ${finale.id}`;
      // No ref: the game is won when every main quest is done (sim logic), which ignores a finale that is not main.
      if (!w.ref && !finale.main) return `the win is finishing every main quest, and the finale ${finale.id} is not a main quest`;
      return "";
    case "boss":
      if (last?.objective.type === "defeat" && last.objective.ref === w.ref) return "";
      return `the win is defeating boss ${w.ref}, which is not the last stage of the finale ${finale.id}`;
    case "flag": {
      let elsewhere = false;
      let inFinale = false;
      const own = new Set<unknown>([finale.rewards, last?.then]);
      forEachActionList(spec, (arr) => {
        if (!arr.some((a) => a.do === "set_flag" && a.ref === w.ref)) return;
        if (own.has(arr)) inFinale = true;
        else elsewhere = true;
      });
      if (inFinale && !elsewhere) return "";
      return elsewhere ? `the win is flag ${w.ref}, which is set outside the finale ${finale.id}` : `the win is flag ${w.ref}, which the finale ${finale.id} does not set when it ends`;
    }
    default:
      return `the win is surviving ${w.n} seconds, whatever happens to the finale ${finale.id}`;
  }
}

function checkWinIsFinale(ctx: Ctx, finale: Quest): void {
  const why = winDisagrees(ctx.spec, finale);
  if (!why) return;
  ctx.add("open.win_not_finale", "win", `Finishing the last mission "${finale.title}" must win the game and nothing else may, but ${why}.`,
    `Set win to { kind: "quest", ref: "${finale.id}" }; if a boss ends the story, make defeating it the finale's last stage.`);
}
