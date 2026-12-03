/**
 * L1 life static checks (docs/FLESHOUT.md): companions, street events, and the actions
 * and condition that name them.
 *
 * - open.life_ref (error): a companion names an NPC, weapon or quest that does not
 *   exist, the same NPC twice, or a `recruit`, `dismiss` or `has_companion` names
 *   someone who is not a companion; a `world_event` action names a kind the game cannot run.
 * - open.event_unfit: a street event kind in `eventKinds` that cannot happen in this game
 *   (error; the reason comes from the engine's own event module), events switched on
 *   with no kinds or kinds listed with events at 0 (warn).
 */
import { WORLD_EVENTS, type GameSpec } from "@gen/spec";
import { eventUnfit } from "@gen/sim/open/life/fit";
import type { Ctx } from "../context";

const COMPANION_ACTIONS = new Set(["recruit", "dismiss"]);

export function checkLife(ctx: Ctx): void {
  const spec = ctx.spec;
  const lf = spec.open?.life;
  const comps = lf?.companions ?? [];
  const companionIds = new Set(comps.map((c) => c.npc));
  const seen = new Set<string>();
  comps.forEach((c, i) => {
    const at = `open.life.companions[${i}]`;
    if (!spec.npcs.some((n) => n.id === c.npc)) {
      ctx.add("open.life_ref", `${at}.npc`, `Companion ${i + 1} names NPC ${c.npc}, who is not in the game.`, `Use the id of an NPC in npcs: ${spec.npcs.slice(0, 6).map((n) => n.id).join(", ")}.`);
    }
    if (seen.has(c.npc)) ctx.add("open.life_ref", `${at}.npc`, `${c.npc} is listed as a companion twice.`, `Remove the second entry.`);
    seen.add(c.npc);
    if (c.weapon && !spec.weapons.some((w) => w.id === c.weapon)) {
      ctx.add("open.life_ref", `${at}.weapon`, `Companion ${c.npc} fights with weapon ${c.weapon}, which is not in the game.`, `Use a weapon id from weapons, or "" for bare hands.`);
    }
    if (c.after && !spec.quests.some((q) => q.id === c.after)) {
      ctx.add("open.life_ref", `${at}.after`, `Companion ${c.npc} can be asked along after quest ${c.after}, which is not in the game.`, `Use the id of a quest the player finishes before meeting them again, or "" to bring them only with the recruit action.`);
    }
  });

  walk(spec, "", (o, path) => {
    const doId = typeof o.do === "string" ? o.do : "";
    const ref = typeof o.ref === "string" ? o.ref : "";
    if (COMPANION_ACTIONS.has(doId)) {
      if (doId === "dismiss" && !ref) return;
      if (!companionIds.has(ref)) {
        ctx.add("open.life_ref", `${path}.ref`, `The ${doId} action names ${ref || "nobody"}, who is not in open.life.companions.`,
          `Add ${ref || "the NPC"} to open.life.companions, or name one of: ${[...companionIds].join(", ") || "(no companions yet)"}.`);
      }
    } else if (doId === "world_event") {
      const why = ref in WORLD_EVENTS ? eventUnfit(spec, ref) : "it is not a street event kind";
      if (why) ctx.add("open.life_ref", `${path}.ref`, `The world_event action starts ${ref || "nothing"}, but ${why}.`, `Name a street event kind this game can run, such as ${fitting(spec).join(", ") || "none: remove the action"}.`);
    } else if (o.test === "has_companion" && ref && !companionIds.has(ref)) {
      ctx.add("open.life_ref", `${path}.ref`, `The has_companion condition asks about ${ref}, who is not in open.life.companions.`, `Add ${ref} to open.life.companions, or leave ref empty for "any companion".`);
    }
  });

  if (!lf) return;
  lf.eventKinds.forEach((k, i) => {
    const why = eventUnfit(spec, k);
    if (why) ctx.add("open.event_unfit", `open.life.eventKinds[${i}]`, `Street event ${k} cannot happen in this game: ${why}.`, `Remove ${k}, or use one that fits: ${fitting(spec).join(", ") || "none"}.`);
  });
  if (lf.events > 0 && !lf.eventKinds.length) {
    ctx.add("open.event_unfit", "open.life.events", `Street events are switched on (tier ${lf.events}) but no kinds are listed, so none ever happens.`, `List kinds in open.life.eventKinds: ${fitting(spec).join(", ") || "none fits this game"}.`, "warn");
  }
  if (lf.events === 0 && lf.eventKinds.length) {
    ctx.add("open.event_unfit", "open.life.eventKinds", `Street event kinds are listed but open.life.events is 0, so none ever happens.`, `Set open.life.events to 1 (rare) to 5 (often), or clear eventKinds.`, "warn");
  }
}

function fitting(spec: GameSpec): string[] {
  return Object.keys(WORLD_EVENTS).filter((k) => !eventUnfit(spec, k));
}

/** Every object in the spec with its path (actions and conditions live in many tables). */
function walk(v: unknown, path: string, fn: (o: Record<string, unknown>, path: string) => void): void {
  if (Array.isArray(v)) {
    v.forEach((x, i) => walk(x, `${path}[${i}]`, fn));
  } else if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    fn(o, path);
    for (const k of Object.keys(o)) walk(o[k], path ? `${path}.${k}` : k, fn);
  }
}
