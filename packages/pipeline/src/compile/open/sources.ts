/**
 * Every item a mission stage asks for has a source the game can play (sky-shepherd job, 2026-12-14: "gather
 * the wool" in a game whose sheep give wool once tamed, "bring the lost lambs" with half of them never put
 * anywhere; eleven missions unproven, nothing played). Settled on the whole spec, in compile after the
 * animals are built and as the static code fix (stages/repair.ts `sourceFix`), so a stored or already
 * compiled spec gets the same answer. In this order, per stage:
 *
 * 1. An animal product: a `gather` of what an animal drops when brought down becomes a `collect` (gather
 *    counts only what is mined or harvested; the bot and the player hunt it). Never in a game that promised
 *    no fighting. A herd animal's daily produce (`Creature.gives`) is NOT such a source: the gather counter
 *    does not count it and no playtest can prove it (the bot does not tame-and-collect), so it falls through.
 * 2. A pickup the stage puts down itself: a `spawn_item` begin action at the stage's landmark, else where the
 *    mission is offered (in an open district); a gather becomes a collect. A collect that already puts its
 *    item down but fewer than it asks, for an item nothing gives again and again, puts down as many as it asks.
 * 3. The stage's simpler form: dropped when its mission has other stages (a gather) or a hand-over that
 *    becomes a talk with the person it was for; otherwise left for the ladder.
 *
 * Then `handOverClosed`: a story stage whose item is mined or made in this game, but whose every source is closed
 * at that point of the story (it needs itself first, only a later mission hands it out, or it grows behind a seal
 * still shut: @gen/verify `sourceLoops`, the static code `open.source_loop`), is handed what it needs at its begin
 * (`give_item`: the copies asked plus what opening the item's own source costs, or the cheapest missing input or
 * station of a craft). Issue #216: "Scrap for the Windows" asked for Scrap that only a Workbench made of Scrap led
 * to; three Scrap at its start shipped the game with its story whole. No mission is cut for this, the first story
 * mission least of all.
 *
 * Nothing here adds an enemy or a fight.
 */
import type { GameSpec, Quest, QuestStage } from "@gen/spec";
import { givenAt, promisesPeace, sourceLoops } from "@gen/verify";
import { obtainable } from "./flesh/settle";
import { stageRemoved } from "./stagedrop";

type Fix = (m: string) => void;

/** Most copies one stage puts down (a mission's pickups stay a handful). */
const MAX_PUT_DOWN = 8;

function placeOf(spec: GameSpec, q: Quest, st: QuestStage): string {
  const lm = (id: string) => !!id && spec.regions.some((r) => r.layout === "top_open" && r.landmarks.some((l) => l.id === id));
  if (st.objective.type === "collect" && lm(st.objective.to)) return st.objective.to;
  const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
  for (const at of [giver?.at ?? "", q.mission?.at ?? "", spec.open?.home ?? ""]) if (lm(at)) return at;
  return "";
}

/**
 * Sources that give an item again and again (a shop, a block, an animal's drop when brought down, a recipe, an
 * enemy's drop, a rule). A herd animal's daily produce (`Creature.gives`) is not counted, as the header says: no
 * playtest can prove a stage that depends on it (the bot has no skill to tame an animal and collect from it), so
 * a stage whose only source it is gets its items put down like any other stage without a source.
 */
function renewable(spec: GameSpec, item: string): boolean {
  if (spec.npcs.some((n) => n.shop.some((s) => s.item === item))) return true;
  if ([...spec.enemies, ...spec.bosses].some((e) => (e.drops ?? []).some((d) => d.item === item))) return true;
  if ((spec.blocks ?? []).some((b) => b.drops.some((d) => d.item === item))) return true;
  if ((spec.creatures ?? []).some((c) => c.drops.some((d) => d.item === item))) return true;
  if ((spec.recipes ?? []).some((r) => r.item === item)) return true;
  return spec.rules.some((r) => r.do.some((a) => (a.do === "give_item" || a.do === "spawn_item") && a.ref === item));
}

/** Sources of an item other than missions putting it down or handing it over. */
function otherSource(spec: GameSpec, item: string): boolean {
  if (renewable(spec, item)) return true;
  if (spec.player.items.some((i) => i.item === item)) return true;
  if (spec.objects.some((o) => o.item === item)) return true;
  if (spec.regions.some((r) => r.beats.some((b) => b.ref === item))) return true;
  return spec.dialogues.some((d) => d.nodes.some((n) => [...n.do, ...n.choices.flatMap((c) => c.do)].some((a) => a.do === "give_item" && a.ref === item)));
}

const minedHere = (spec: GameSpec, item: string) => (spec.blocks ?? []).some((b) => b.abundance > 0 && b.drops.some((d) => d.item === item));

export function settleSources(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const peaceful = promisesPeace(spec);
  const name = (id: string) => spec.items.find((i) => i.id === id)?.name ?? id;
  for (const q of spec.quests) {
    if (!q.mission) continue;
    for (let si = 0; si < q.stages.length; si++) {
      const st = q.stages[si]!;
      const o = st.objective;
      if (!o.ref || !spec.items.some((i) => i.id === o.ref)) continue;
      const begin = st.begin ?? [];
      const puts = begin.filter((a) => a.do === "spawn_item" && a.ref === o.ref).reduce((n, a) => n + Math.max(1, a.n), 0);
      const n = Math.max(1, o.n);
      const where = `mission ${q.id} stage ${si + 1}`;
      if (o.type === "gather") {
        if (minedHere(spec, o.ref)) continue;
        // 1. An animal that drops it when brought down: the stage collects what the hunt gives.
        const prey = (spec.creatures ?? []).find((c) => c.kind !== "fish" && c.drops.some((d) => d.item === o.ref));
        if (prey && !peaceful) {
          o.type = "collect";
          st.text = `Collect ${n} ${name(o.ref)}`.slice(0, 80);
          fix(`${where}: gather ${o.ref} counts only what is mined, and ${prey.name} gives it; the stage now asks to collect ${n} ${name(o.ref)}`);
          continue;
        }
        // 2. A pickup the stage puts down.
        const herd = (spec.creatures ?? []).find((c) => c.gives === o.ref);
        const at = placeOf(spec, q, st);
        if (at) {
          o.type = "collect";
          if (puts < n) st.begin = [...begin, { do: "spawn_item", ref: o.ref, n: Math.min(MAX_PUT_DOWN, n - puts), at, text: "" }];
          o.n = Math.min(n, puts + MAX_PUT_DOWN);
          st.text = `Collect ${o.n} ${name(o.ref)}`.slice(0, 80);
          fix(`${where}: nothing mined gives ${o.ref}${herd ? ` (${herd.name} gives it once a day when tame, which is not mining)` : ""}; the stage puts ${o.n} down at ${at} to collect`);
          continue;
        }
        // 3. The simpler form.
        if (q.stages.length > 1) {
          q.stages.splice(si, 1);
          for (const m of stageRemoved(spec.rules, q.id, si, "before")) fix(m);
          fix(`${where}: gather ${o.ref} could never finish (nothing gives it); dropped`);
          si--;
        }
        continue;
      }
      if (o.type !== "collect" && o.type !== "deliver") continue;
      // A stage that collects what an earlier stage of its mission collected is about that item, not a source.
      if (q.stages.slice(0, si).some((x) => x.objective.type === "collect" && x.objective.ref === o.ref)) continue;
      if (o.type === "collect" && puts > 0 && puts < n && !renewable(spec, o.ref)) {
        // The stage puts its item down itself, fewer than it asks, and nothing gives it again and again: the copies
        // elsewhere (one in a chest, one another mission puts down and has handed over) are not this stage's to
        // count on ("Collect 6 Lost Lambs at the Lookout Tower" put 3 there). It puts down as many as it asks.
        const add = Math.min(MAX_PUT_DOWN, n) - puts;
        const sp = begin.find((a) => a.do === "spawn_item" && a.ref === o.ref)!;
        if (add > 0) sp.n = Math.max(1, sp.n) + add;
        if (puts + Math.max(0, add) < n) o.n = puts + Math.max(0, add);
        fix(`${where}: asked for ${n} ${o.ref} and put down ${puts} (nothing gives it again and again); it puts down ${puts + Math.max(0, add)}${o.n < n ? ` and asks for ${o.n}` : ""}`);
        continue;
      }
      if (puts > 0 || otherSource(spec, o.ref)) continue;
      // A mission before it hands it out or puts it down (a reward, a stage's start or its end: the chased car's
      // ledger). A later mission's or an unrelated side mission's does not count (issue #216, @gen/verify givenAt).
      if (givenAt(spec, { quest: q.id, stage: si }).has(o.ref)) continue;
      const at = placeOf(spec, q, st);
      if (at) {
        st.begin = [...begin, { do: "spawn_item", ref: o.ref, n: Math.min(MAX_PUT_DOWN, n), at, text: "" }];
        if (n > MAX_PUT_DOWN) o.n = MAX_PUT_DOWN;
        fix(`${where}: nothing in the game gives ${o.ref}; the stage puts ${Math.min(MAX_PUT_DOWN, n)} down at ${at}`);
        continue;
      }
      if (o.type === "deliver" && spec.npcs.some((x) => x.id === o.to)) {
        st.objective = { type: "talk", ref: o.to, to: "", n: 1 };
        st.text = `Talk to ${spec.npcs.find((x) => x.id === o.to)?.name ?? o.to}`.slice(0, 80);
        fix(`${where}: nothing in the game gives ${o.ref}; the hand-over became a talk with ${o.to}`);
      } else if (q.stages.length > 1) {
        q.stages.splice(si, 1);
        for (const m of stageRemoved(spec.rules, q.id, si, "before")) fix(m);
        fix(`${where}: collect ${o.ref} could never finish (nothing gives it); dropped`);
        si--;
      }
    }
  }
  handOverClosed(spec, fix);
}

/** Most rounds of hand-overs one settle makes (a hand-over early in the story can open the stages after it). */
const HAND_ROUNDS = 12;

/** Story stages whose every source is closed at their point of the story are handed what they need (header). */
export function handOverClosed(spec: GameSpec, fix: Fix): void {
  if (!spec.open) return;
  const name = (id: string) => spec.items.find((i) => i.id === id)?.name ?? id;
  const done = new Set<string>();
  for (let round = 0; round < HAND_ROUNDS; round++) {
    const loop = sourceLoops(spec).find((l) => l.hand && l.copies > 0 && !done.has(`${l.quest}:${l.si}:${l.hand}`));
    if (!loop) return;
    done.add(`${loop.quest}:${loop.si}:${loop.hand}`);
    const st = spec.quests[loop.qi]!.stages[loop.si]!;
    const begin = st.begin ?? [];
    const had = begin.find((a) => a.do === "give_item" && a.ref === loop.hand);
    if (had) had.n = Math.max(had.n, loop.copies);
    else st.begin = [...begin, { do: "give_item", ref: loop.hand, n: loop.copies, at: "", text: "" }];
    fix(`mission ${loop.quest} stage ${loop.si + 1}: every source of ${loop.item} is closed at this point of the story (${loop.why}); the stage hands over ${loop.copies} ${name(loop.hand)} at its start`);
  }
}
