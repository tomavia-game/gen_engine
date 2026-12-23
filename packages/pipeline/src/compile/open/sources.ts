import type { GameSpec, Quest, QuestStage } from "@gen/spec";
import { givenAt, promisesPeace, sourceLoops } from "@gen/verify";
import { obtainable } from "./flesh/settle";
import { stageRemoved } from "./stagedrop";

type Fix = (m: string) => void;

const MAX_PUT_DOWN = 8;

function placeOf(spec: GameSpec, q: Quest, st: QuestStage): string {
  const lm = (id: string) => !!id && spec.regions.some((r) => r.layout === "top_open" && r.landmarks.some((l) => l.id === id));
  if (st.objective.type === "collect" && lm(st.objective.to)) return st.objective.to;
  const giver = spec.npcs.find((n) => n.id === q.mission?.giver);
  for (const at of [giver?.at ?? "", q.mission?.at ?? "", spec.open?.home ?? ""]) if (lm(at)) return at;
  return "";
}

function renewable(spec: GameSpec, item: string): boolean {
  if (spec.npcs.some((n) => n.shop.some((s) => s.item === item))) return true;
  if ([...spec.enemies, ...spec.bosses].some((e) => (e.drops ?? []).some((d) => d.item === item))) return true;
  if ((spec.blocks ?? []).some((b) => b.drops.some((d) => d.item === item))) return true;
  if ((spec.creatures ?? []).some((c) => c.drops.some((d) => d.item === item))) return true;
  if ((spec.recipes ?? []).some((r) => r.item === item)) return true;
  return spec.rules.some((r) => r.do.some((a) => (a.do === "give_item" || a.do === "spawn_item") && a.ref === item));
}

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
        const prey = (spec.creatures ?? []).find((c) => c.kind !== "fish" && c.drops.some((d) => d.item === o.ref));
        if (prey && !peaceful) {
          o.type = "collect";
          st.text = `Collect ${n} ${name(o.ref)}`.slice(0, 80);
          fix(`${where}: gather ${o.ref} counts only what is mined, and ${prey.name} gives it; the stage now asks to collect ${n} ${name(o.ref)}`);
          continue;
        }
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
        if (q.stages.length > 1) {
          q.stages.splice(si, 1);
          for (const m of stageRemoved(spec.rules, q.id, si, "before")) fix(m);
          fix(`${where}: gather ${o.ref} could never finish (nothing gives it); dropped`);
          si--;
        }
        continue;
      }
      if (o.type !== "collect" && o.type !== "deliver") continue;
      if (q.stages.slice(0, si).some((x) => x.objective.type === "collect" && x.objective.ref === o.ref)) continue;
      if (o.type === "collect" && puts > 0 && puts < n && !renewable(spec, o.ref)) {
        const add = Math.min(MAX_PUT_DOWN, n) - puts;
        const sp = begin.find((a) => a.do === "spawn_item" && a.ref === o.ref)!;
        if (add > 0) sp.n = Math.max(1, sp.n) + add;
        if (puts + Math.max(0, add) < n) o.n = puts + Math.max(0, add);
        fix(`${where}: asked for ${n} ${o.ref} and put down ${puts} (nothing gives it again and again); it puts down ${puts + Math.max(0, add)}${o.n < n ? ` and asks for ${o.n}` : ""}`);
        continue;
      }
      if (puts > 0 || otherSource(spec, o.ref)) continue;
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

const HAND_ROUNDS = 12;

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
