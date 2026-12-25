import {
  BUILD_COST, CASE, CLOCK_PLAN, HOLD, SHAPE_FLAG, TALLIES, caseOf, clockOf, clockSpan, heistOf, holdOf, momentAt, momentsInOrder,
  type CaseShape, type ClockShape, type GameSpec, type HeistShape, type HoldShape, type ShapeDifficulty,
} from "@gen/spec";
import type { Ctx } from "../context";
import { flagUses } from "../dialogue";
import { errandTimes, itemRegions } from "./times";

const STOPS = new Set(["wall", "turret", "trap"]);
const costOf = (tier: number) => BUILD_COST[tier as 1 | 2 | 3 | 4 | 5];
const shapeStageFlags = (kind: string): string[] =>
  kind === "heist" ? [SHAPE_FLAG.heistWay, SHAPE_FLAG.heistOut] : kind === "case" ? [SHAPE_FLAG.caseReady, SHAPE_FLAG.caseNamed] : kind === "hold" ? [SHAPE_FLAG.holdDone] : [];
const said = (n: number) => `${Math.round(n)} seconds`;

function rightRegion(ctx: Ctx, holder: { region: string }, region: string | undefined, path: string, what: string): void {
  if (!region || holder.region === region) return;
  ctx.fixed("shape.region", path, `${what} is in ${region}, not in ${holder.region}; the region was corrected.`);
  holder.region = region;
}

function fixCase(ctx: Ctx, c: CaseShape): void {
  c.suspects = [...new Set(c.suspects)];
  if (!c.suspects.includes(c.culprit)) {
    if (c.suspects.length >= 6) c.suspects.pop();
    c.suspects.push(c.culprit);
    ctx.fixed("shape.case_suspect", "shape.suspects", `The culprit ${c.culprit} was not among the suspects, so the player could never name them; added.`);
  }
  c.clues.forEach((x, i) => {
    const path = `shape.clues[${i}]`;
    const home = x.from === "person" ? ctx.spec.npcs.find((n) => n.id === x.ref)?.region
      : x.from === "thing" ? ctx.spec.objects.find((o) => o.id === x.ref)?.region
        : ctx.spec.regions.find((r) => r.id === x.region && r.landmarks.some((l) => l.id === x.ref))?.id ?? ctx.spec.regions.find((r) => r.landmarks.some((l) => l.id === x.ref))?.id;
    rightRegion(ctx, x, home, `${path}.region`, `Clue ${x.id}`);
    const seen = new Set([x.id]);
    let at: CaseShape["clues"][number] | undefined = x;
    while (at?.after) {
      at = c.clues.find((y) => y.id === at!.after);
      if (at && !seen.has(at.id)) { seen.add(at.id); continue; }
      ctx.fixed("shape.case_order", `${path}.after`, `Clue ${x.id} waits for ${x.after}, ${at ? "which waits for it in turn" : "which leads to a clue that does not exist"}; it no longer waits.`);
      x.after = "";
      break;
    }
  });
  if (c.need > c.clues.length) {
    ctx.fixed("shape.case_need", "shape.need", `The case needs ${c.need} clues but has ${c.clues.length}; lowered.`);
    c.need = c.clues.length;
  }
}

function checkCase(ctx: Ctx, c: CaseShape): void {
  const on = (id: string) => c.clues.filter((x) => x.points === id).length;
  const cleared = (id: string) => c.clues.some((x) => x.clears.includes(id));
  if (on(c.culprit) < CASE.minOnCulprit) {
    ctx.add("shape.case_evidence", "shape.clues", `${on(c.culprit)} of the clues point at the culprit ${c.culprit}; the player needs at least ${CASE.minOnCulprit} to know.`, `Set points: "${c.culprit}" on ${CASE.minOnCulprit - on(c.culprit)} more.`);
  }
  if (cleared(c.culprit)) ctx.add("shape.case_evidence", "shape.clues", `A clue clears ${c.culprit}, who did it, so the clues lie to the player.`, `Take ${c.culprit} out of clears.`);
  for (const id of c.suspects) {
    if (id === c.culprit || cleared(id) || on(id) < on(c.culprit)) continue;
    ctx.add("shape.case_evidence", "shape.clues", `As many clues point at ${id} as at the culprit ${c.culprit}, and none clears ${id}, so nobody can tell.`, `Add ${id} to the clears of a clue, or point one clue fewer at them.`);
  }
  const told = (ctx.spec.endings ?? []).some((e) => e.if.some((x) => (x.test === "flag" && /^case_(?:right|named_)/.test(x.ref)) || (x.test === "tally" && x.ref === "right")));
  if (!told) ctx.add("shape.case_ending", "endings", `No ending asks whether the player named the right person, so being wrong changes nothing.`, `Give one ending if: [{ test: "flag", ref: "${SHAPE_FLAG.caseRight}" }] and leave another for a wrong name.`);
}

function fixHeist(ctx: Ctx, h: HeistShape): void {
  h.intel.forEach((x, i) => {
    const home = x.from ? (ctx.spec.npcs.find((n) => n.id === x.from) ?? ctx.spec.objects.find((o) => o.id === x.from))?.region : x.at ? ctx.spec.regions.find((r) => r.landmarks.some((l) => l.id === x.at))?.id : undefined;
    rightRegion(ctx, x, home, `shape.intel[${i}].region`, `What the player learns from ${x.from || x.at}`);
  });
}

const special = (spec: GameSpec, id: string) => spec.regions.some((r) => r.id === id && r.layout !== "top_open");

function checkHeist(ctx: Ctx, h: HeistShape): void {
  if (ctx.spec.open && !special(ctx.spec, h.place)) ctx.add("shape.heist_place", "shape.place", `${h.place} is a district, and the player can walk into a district from anywhere.`, "Break into a special region: layout top_dungeon or top_interior.");
  if (h.place === h.out) ctx.add("shape.heist_place", "shape.out", `The way out of ${h.place} leads to ${h.out} itself, so there is no getting out.`, "Name another region in out.");
  if (h.place === ctx.spec.start) ctx.add("shape.heist_place", "shape.place", `The player starts inside ${h.place}, the place to break into.`, "Start the game in a region outside it.");
  h.approaches.forEach((a, i) => {
    if (a.item && !itemRegions(ctx.spec, a.item).some((r) => r !== h.place)) {
      ctx.add("shape.heist_item", `shape.approaches[${i}].item`, `The way in ${a.id} needs ${a.item}, which nothing outside ${h.place} gives the player.`, `Put ${a.item} in a chest or with a person in another region.`);
    }
  });
  if (h.approaches.every((a) => a.item)) ctx.add("shape.heist_ways", "shape.approaches", "Every way in needs an item, so a player who finds none is shut out.", "Leave item empty on one of them.");
  const where = itemRegions(ctx.spec, h.target).filter((r) => r !== h.place);
  if (where.length) ctx.add("shape.heist_target", "shape.target", `${h.target} can also be had ${where[0] ? `in ${where.join(", ")}` : "from the start"}, so nobody has to go into ${h.place}.`, `Leave ${h.target} only in ${h.place}.`);
  h.intel.forEach((x, i) => {
    if (x.region === h.place) ctx.add("shape.heist_intel", `shape.intel[${i}].region`, `${x.id} can only be learned inside ${h.place}, when the way in is already chosen.`, "Put it in a region outside.");
  });
}

function partFor(c: ClockShape, seconds: number, open: boolean): number {
  return Math.ceil((seconds * CLOCK_PLAN.saveMargin * CLOCK_PLAN.parts) / clockSpan(c, open));
}

function daySeconds(spec: GameSpec, c: ClockShape): number {
  const time = errandTimes(spec);
  let at = spec.start;
  let sum = 0;
  for (const m of momentsInOrder(c)) {
    const t = m.saved ? time(m.saved, at) : null;
    if (!t) continue;
    sum += t.seconds;
    at = t.at;
  }
  return sum;
}

function fixClock(ctx: Ctx, c: ClockShape): void {
  const open = !!ctx.spec.open;
  const time = errandTimes(ctx.spec);
  const trips = c.moments.map((m) => (m.saved ? time(m.saved, ctx.spec.start) : null));
  const day = c.mode === "loop" ? daySeconds(ctx.spec, c) * CLOCK_PLAN.dayMargin : 0;
  const longest = Math.max(day, ...trips.map((t) => (t ? t.seconds * CLOCK_PLAN.saveMargin : 0)));
  const was = c.span;
  while (clockSpan(c, open) < longest && c.span < 5) c.span++;
  if (c.span !== was) ctx.fixed("shape.clock_time", "shape.span", `What the player has to do takes about ${said(longest)} with some room, longer than span ${was}; raised to ${c.span}.`);
  if (clockSpan(c, open) < longest) return;
  c.moments.forEach((m, i) => {
    const t = trips[i];
    if (!t || t.seconds * CLOCK_PLAN.saveMargin <= momentAt(c, m.at, open)) return;
    const at = Math.min(CLOCK_PLAN.parts, partFor(c, t.seconds, open));
    ctx.fixed("shape.clock_time", `shape.moments[${i}].at`, `${m.id} came after ${said(momentAt(c, m.at, open))}, but stopping it takes about ${said(t.seconds)}; moved from ${m.at} to ${at}.`);
    m.at = at;
  });
}

function checkClock(ctx: Ctx, c: ClockShape): void {
  const open = !!ctx.spec.open;
  const set = new Set(flagUses(ctx.spec).sets.map((s) => s.flag));
  const time = errandTimes(ctx.spec);
  c.moments.forEach((m, i) => {
    if (!m.saved) return;
    const path = `shape.moments[${i}]`;
    if (!set.has(m.saved)) return void ctx.add("shape.clock_unsavable", `${path}.saved`, `${m.id} is stopped by flag ${m.saved}, which nothing sets.`, `Add { do: "set_flag", ref: "${m.saved}" } to what the player does to stop it, or leave saved empty.`);
    const t = time(m.saved, ctx.spec.start);
    if (t && t.seconds * CLOCK_PLAN.saveMargin > momentAt(c, m.at, open)) {
      ctx.add("shape.clock_time", `${path}.at`, `Stopping ${m.id} takes about ${said(t.seconds)}, and it comes after ${said(momentAt(c, m.at, open))} of the longest night there is.`, "Put what stops it nearer to the start.");
    }
  });
  if (!c.moments.some((m) => m.saved && set.has(m.saved))) ctx.add("shape.clock_unsavable", "shape.moments", "Nothing the player does stops any of the moments, so there is nothing to choose.", "Give at least two moments a saved flag that a choice or a switch sets.");
  if (c.mode !== "loop") return;
  if (open) return void ctx.add("shape.clock_open", "shape.mode", "In an open world the clock runs once over the whole story; a day that repeats would take back finished missions.", 'Set mode to "once".');
  if (!c.keep.length) ctx.add("shape.clock_keep", "shape.keep", "The day repeats, but nothing the player learns is kept from one day to the next.", "Name in keep the flags for what people tell the player.");
  const day = daySeconds(ctx.spec, c);
  if (day * CLOCK_PLAN.dayMargin > clockSpan(c, open)) ctx.add("shape.clock_time", "shape.span", `Stopping everything in one day takes about ${said(day)}, and the day lasts ${said(clockSpan(c, open))}.`, "Leave out a moment, or put them nearer to each other.");
}

function fixHold(ctx: Ctx, h: HoldShape): void {
  const heart = ctx.spec.objects.find((o) => o.id === h.heart);
  if (heart && heart.type !== "pylon") {
    ctx.fixed("shape.hold_heart", "shape.heart", `${h.heart} was a ${heart.type}; what the player keeps standing is a pylon.`);
    heart.type = "pylon";
  }
  if (heart && heart.region !== h.region) {
    ctx.fixed("shape.hold_heart", "shape.region", `${h.heart} stands in ${heart.region}, but the attacks come to ${h.region}; it was moved there.`);
    heart.region = h.region;
    heart.at = "";
  }
  const start = HOLD.start[ctx.spec.meta.difficulty as ShapeDifficulty] ?? HOLD.start.standard;
  const stops = h.builds.filter((b) => STOPS.has(b.kind)).sort((a, b) => a.cost - b.cost)[0];
  if (!stops || costOf(stops.cost) <= start) return;
  const cost = [5, 4, 3, 2, 1].find((t) => costOf(t) <= start)!;
  ctx.fixed("shape.hold_builds", `shape.builds[${h.builds.indexOf(stops)}].cost`, `Nothing that stops an attacker could be paid for before the first attack; ${stops.id} now costs tier ${cost}, not ${stops.cost}.`);
  stops.cost = cost;
}

function checkHold(ctx: Ctx, h: HoldShape): void {
  if (ctx.spec.open && !special(ctx.spec, h.region)) ctx.add("shape.hold_place", "shape.region", `${h.region} is a district, which has no edge to hold.`, "Hold a special region with layout top_arena.");
  if (!ctx.spec.enemies.length) ctx.add("shape.hold_enemies", "enemies", "The game has no enemies, so nothing attacks.", "Add three enemies that differ, one of them tough.");
  const region = ctx.spec.regions.find((r) => r.id === h.region);
  if (ctx.spec.enemies.length && region && new Set(region.enemies.map((e) => e.enemy)).size < 2) {
    ctx.add("shape.hold_enemies", "shape.region", `${h.region} names fewer than two kinds of enemy, so every attack is the same.`, "Name three in its enemies, one of them tough.", "warn");
  }
  if (!h.builds.some((b) => STOPS.has(b.kind))) ctx.add("shape.hold_builds", "shape.builds", "Nothing the player can build stops or hurts an attacker.", "Add a wall, a turret or a trap.");
}

function checkOpenFinale(ctx: Ctx): void {
  const { spec } = ctx;
  if (!spec.open || !spec.shape || spec.shape.kind === "journey") return;
  if (spec.open.story?.endings.length && spec.endings?.length) ctx.add("ending.two_lists", "open.story.endings", "The game has two lists of endings, and only the one at the top is read.", "Move every ending to endings and leave open.story.endings empty.");
  const flags = new Set(shapeStageFlags(spec.shape.kind));
  if (!flags.size) return;
  const at = spec.quests.filter((q) => q.stages.some((s) => s.objective.type === "choice" && flags.has(s.objective.ref)));
  if (at.length !== 1 || at[0]!.mission?.kind !== "finale") ctx.add("shape.open_finale", "shape.kind", `The ${spec.shape.kind} must be the finale's own stages, and ${at.length ? `it is in ${at.map((q) => q.id).join(", ")}` : "no mission has them"}.`, "Give the story one finale mission.");
}

function checkEndings(ctx: Ctx): void {
  const list = ctx.spec.endings ?? [];
  list.forEach((e, i) => {
    e.if.forEach((c, k) => {
      if (c.test === "tally" && !(c.ref in TALLIES)) ctx.add("ending.tally", `endings[${i}].if[${k}].ref`, `Ending ${e.id} asks for the count "${c.ref}", which the game does not keep.`, `Use one of: ${Object.keys(TALLIES).join(", ")}.`);
    });
    if (!e.if.length && i < list.length - 1) ctx.add("ending.never", `endings[${i}]`, `Ending ${e.id} has no conditions and is not the last, so no ending after it is ever reached.`, "Move it to the end.");
  });
}

export function fixShape(ctx: Ctx): void {
  const { spec } = ctx;
  if (spec.open && clockOf(spec)?.mode === "loop") {
    clockOf(spec)!.mode = "once";
    ctx.fixed("shape.clock_open", "shape.mode", "In an open world the clock runs once over the whole story; it no longer repeats.");
  }
  const heist = heistOf(spec), clock = clockOf(spec), mystery = caseOf(spec), hold = holdOf(spec);
  if (heist) fixHeist(ctx, heist);
  if (clock) fixClock(ctx, clock);
  if (mystery) fixCase(ctx, mystery);
  if (hold) fixHold(ctx, hold);
}

export function checkShape(ctx: Ctx): void {
  const { spec } = ctx;
  const heist = heistOf(spec), clock = clockOf(spec), mystery = caseOf(spec), hold = holdOf(spec);
  if (heist) checkHeist(ctx, heist);
  if (clock) checkClock(ctx, clock);
  if (mystery) checkCase(ctx, mystery);
  if (hold) checkHold(ctx, hold);
  checkOpenFinale(ctx);
  checkEndings(ctx);
}
