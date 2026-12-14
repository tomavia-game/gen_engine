/**
 * Story checks (M1, docs/FLESHOUT.md): acts, endings, calls, the rival, the tail
 * objective and stealth stages.
 *
 * - Acts: mission act numbers lie in 1..acts.length, every act has a story mission (or
 *   the finale), and no mission requires one of a later act (the sim holds a later act's
 *   missions back until the earlier acts' story missions are done, so that would never
 *   be offered).
 * - Endings: ids are unique, the last has no conditions (so one always applies),
 *   set_ending names an ending.
 * - Calls and the rival name NPCs.
 * - A tail follows an NPC placed in a district to a landmark in a district (the target
 *   walks or drives the roads there).
 * - A stage with a `spotted` fail in a game whose player can never sneak is a warning.
 */
import type { GameSpec } from "@gen/spec";
import type { Ctx } from "../context";
import { forEachActionList } from "../view";
import { isDistrict } from "./model";
import { checkEndingReach } from "./endings";
import { checkCast } from "./cast";
import { checkKeys } from "./keys";
import { checkStagePlaces } from "./stageplace";

const storyKind = (k: string | undefined) => k === "story" || k === "finale";

export function checkStory(ctx: Ctx): void {
  const spec = ctx.spec;
  if (!spec.open) return;
  checkActs(ctx, spec);
  checkEndings(ctx, spec);
  checkEndingReach(ctx);
  checkCast(ctx);
  checkKeys(ctx);
  checkStagePlaces(ctx);
  checkCalls(ctx, spec);
  checkTails(ctx, spec);
  checkSneak(ctx, spec);
}

function checkActs(ctx: Ctx, spec: GameSpec): void {
  const acts = spec.open!.story?.acts ?? [];
  const actOf = new Map<string, number>();
  spec.quests.forEach((q, qi) => {
    const a = q.mission?.act;
    if (a === undefined) return;
    actOf.set(q.id, a);
    if (!acts.length) {
      ctx.add("open.story_act", `quests[${qi}].mission.act`, `Mission ${q.id} is in act ${a}, but the game has no acts.`,
        `Add the acts to open.story.acts, or remove act from the missions.`);
    } else if (a > acts.length) {
      ctx.add("open.story_act", `quests[${qi}].mission.act`, `Mission ${q.id} is in act ${a}, but the game has only ${acts.length} acts.`,
        `Use an act from 1 to ${acts.length}, or add the missing acts.`);
    }
  });
  if (!acts.length) return;
  acts.forEach((act, ai) => {
    const n = ai + 1;
    if (!spec.quests.some((q) => q.mission?.act === n && storyKind(q.mission.kind))) {
      ctx.add("open.story_act", `open.story.acts[${ai}]`, `Act ${n} ("${act.title}") has no story mission, so it begins and ends at once.`,
        `Give act ${n} at least one story mission (set mission.act to ${n}), or remove the act and renumber the others.`);
    }
  });
  spec.quests.forEach((q, qi) => {
    const a = q.mission?.act ?? 0;
    q.mission?.requires.forEach((r, ri) => {
      if (r.kind !== "quest") return;
      const b = actOf.get(r.ref) ?? 0;
      if (a && b > a) {
        ctx.add("open.story_act_order", `quests[${qi}].mission.requires[${ri}]`,
          `Mission ${q.id} (act ${a}) requires ${r.ref} from the later act ${b}; act ${b} waits for act ${a}'s story missions, so neither is ever offered.`,
          `Require a mission of act ${a} or earlier, or move ${q.id} to act ${b} or later.`);
      }
    });
  });
  const finale = spec.quests.findIndex((q) => q.mission?.kind === "finale");
  const fa = spec.quests[finale]?.mission?.act;
  if (finale >= 0 && fa !== undefined && fa !== acts.length) {
    ctx.add("open.story_act", `quests[${finale}].mission.act`, `The finale ${spec.quests[finale]!.id} is in act ${fa}, not the last act (${acts.length}).`,
      `Put the finale in act ${acts.length}.`, "warn");
  }
  const missing = spec.quests.findIndex((q) => storyKind(q.mission?.kind) && q.mission?.act === undefined);
  if (missing >= 0) {
    ctx.add("open.story_act", `quests[${missing}].mission.act`, `Story mission ${spec.quests[missing]!.id} names no act although the game has acts; it is never held back and never counts toward an act.`,
      `Set mission.act on every story mission and the finale.`, "warn");
  }
}

function checkEndings(ctx: Ctx, spec: GameSpec): void {
  const endings = spec.open!.story?.endings ?? [];
  const seen = new Set<string>();
  endings.forEach((e, ei) => {
    if (seen.has(e.id)) ctx.add("open.story_ending", `open.story.endings[${ei}].id`, `Two endings are called ${e.id}.`, `Give every ending its own id.`);
    seen.add(e.id);
  });
  const last = endings[endings.length - 1];
  if (last && last.if.length) {
    ctx.add("open.story_ending", `open.story.endings[${endings.length - 1}].if`, `The last ending (${last.id}) has conditions, so a win where none holds shows the plain win text.`,
      `Remove the conditions from the last ending so one always applies.`, "warn");
  }
  forEachActionList(spec, (arr, path) => arr.forEach((a, i) => {
    if (a.do !== "set_ending") return;
    if (!seen.has(a.ref)) {
      ctx.add("open.story_ending", `${path}[${i}].ref`, `set_ending names ${a.ref || "nothing"}, which is not an ending.`,
        endings.length ? `Use one of: ${endings.map((e) => e.id).join(", ")}.` : `Add the ending to open.story.endings.`);
    }
  }));
}

function checkCalls(ctx: Ctx, spec: GameSpec): void {
  const npcs = new Set(spec.npcs.map((n) => n.id));
  forEachActionList(spec, (arr, path) => arr.forEach((a, i) => {
    if (a.do !== "call") return;
    if (!npcs.has(a.ref)) ctx.add("open.story_ref", `${path}[${i}].ref`, `A call comes from ${a.ref || "nobody"}, who is not a character of the game.`, `Set ref to the id of the NPC who calls.`);
    const text = (a as { text?: string }).text ?? "";
    if (!text.trim()) ctx.add("open.story_ref", `${path}[${i}].text`, `A call from ${a.ref} has no text.`, `Write what they say in text.`, "warn");
  }));
  const rival = spec.open!.story?.rival ?? "";
  if (rival && !npcs.has(rival)) ctx.add("open.story_ref", "open.story.rival", `The rival ${rival} is not a character of the game.`, `Set open.story.rival to an NPC id, or to "".`);
}

function checkTails(ctx: Ctx, spec: GameSpec): void {
  const districts = new Set(spec.regions.filter(isDistrict).map((r) => r.id));
  const landmarkRegion = new Map<string, string>();
  for (const r of spec.regions) for (const l of r.landmarks) landmarkRegion.set(l.id, r.id);
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => {
    const o = st.objective;
    if (o.type !== "tail") return;
    const path = `quests[${qi}].stages[${si}].objective`;
    const npc = spec.npcs.find((n) => n.id === o.ref);
    if (!npc) {
      ctx.add("open.story_tail", `${path}.ref`, `The tail in ${q.id} follows ${o.ref || "nobody"}, who is not a character of the game.`, `Set ref to the NPC to follow.`);
    } else if (!districts.has(npc.region)) {
      ctx.add("open.story_tail", `${path}.ref`, `The tail in ${q.id} follows ${npc.id}, who stands in ${npc.region}, not on the streets of a district.`,
        `Place ${npc.id} in a district, or follow someone who is.`);
    }
    const lr = landmarkRegion.get(o.to);
    if (!o.to || lr === undefined) {
      ctx.add("open.story_tail", `${path}.to`, `The tail in ${q.id} leads to ${o.to || "nowhere"}, which is not a landmark.`, `Set to to the landmark the target walks or drives to.`);
    } else if (!districts.has(lr)) {
      ctx.add("open.story_tail", `${path}.to`, `The tail in ${q.id} leads to ${o.to} in ${lr}, which no road reaches.`, `Pick a landmark in a district.`);
    }
    if (st.timer) ctx.add("open.story_tail", `quests[${qi}].stages[${si}].timer`, `A tail stage has a timer; the target sets the pace.`, `Remove the timer.`, "warn");
  }));
}

function checkSneak(ctx: Ctx, spec: GameSpec): void {
  let can = spec.player.abilities.includes("sneak");
  if (!can) forEachActionList(spec, (arr) => { if (arr.some((a) => a.do === "grant_ability" && a.ref === "sneak")) can = true; });
  if (!can) can = spec.items.some((it) => it.kind === "ability" && it.ref === "sneak");
  if (can) return;
  spec.quests.forEach((q, qi) => q.stages.forEach((st, si) => (st.fail ?? []).forEach((f, fi) => {
    if (f.kind !== "spotted") return;
    ctx.add("open.story_no_sneak", `quests[${qi}].stages[${si}].fail[${fi}]`, `Stage ${si + 1} of ${q.id} fails when the player is seen, but the player can never sneak.`,
      `Give the player the sneak ability (player.abilities or a reward before this mission), or drop the spotted fail.`, "warn");
  })));
}
