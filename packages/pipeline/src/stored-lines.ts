/**
 * What a model-free repair changed in a stored open world, one sentence per change, in the game's own names
 * (the republish check's `repaired` list). Read off the two specs, so every difference a fix made is named whether
 * or not the revision diff has a sentence for it: the win, locks on ways and objects, who a companion joins
 * after, which fighters a group lost, where a story key can no longer be had, a district whose buildings no
 * longer start wave fights. The lead's finding on the four
 * published open worlds (2026-12-14): the list said "nothing a player sees changed" while groups lost every
 * member, companions joined later and a tower was shut.
 */
import type { GameSpec, Gate } from "@gen/spec";
import { choiceNodes, finalChoices } from "@gen/verify";

const plural = (s: string) => (/s$/i.test(s) ? s : `${s}s`);

export function storedRepairLines(before: GameSpec, after: GameSpec): string[] {
  const out: string[] = [];
  const quest = (id: string) => after.quests.find((q) => q.id === id)?.title || before.quests.find((q) => q.id === id)?.title || id;
  const item = (id: string) => after.items.find((i) => i.id === id)?.name || id;
  const region = (id: string) => after.regions.find((r) => r.id === id)?.name || id;
  const npc = (id: string) => after.npcs.find((n) => n.id === id)?.name || id;
  const foe = (id: string) => [...after.enemies, ...after.bosses].find((e) => e.id === id)?.name || id;
  const how = (g: Gate): string => {
    if (g.kind === "quest") return `it opens when you finish "${quest(g.ref)}"`;
    if (g.kind === "key" || g.kind === "items") return `you need ${item(g.ref)} to get in`;
    // A flag: the mission that sets it, when one does.
    const setter = after.quests.find((q) => [...q.rewards, ...q.stages.flatMap((st) => [...st.then, ...(st.begin ?? [])])].some((a) => a.do === "set_flag" && a.ref === g.ref));
    return setter ? `the story opens it in "${setter.title}"` : "the story opens it";
  };
  const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

  // The win.
  if (!same({ k: before.win.kind, r: before.win.ref }, { k: after.win.kind, r: after.win.ref }) && after.win.kind === "quest") out.push(`The game is now won by finishing "${quest(after.win.ref)}".`);

  // Ways between places.
  for (const r of after.regions) {
    const was = before.regions.find((x) => x.id === r.id);
    for (const c of r.connections) {
      const old = was?.connections.find((x) => x.to === c.to)?.gate;
      if (same(old, c.gate)) continue;
      // A way that was locked and opens with something else now (#290: sooner, with the mission that takes you there).
      if (c.gate && old) out.push(`The way into ${region(c.to)} has changed: ${how(c.gate)}${old.kind === "quest" && c.gate.kind === "quest" ? `, not "${quest(old.ref)}"` : ""}.`);
      else if (c.gate) out.push(`The way into ${region(c.to)} is locked now: ${how(c.gate)}.`);
      else out.push(`The way into ${region(c.to)} is open from the start now.`);
    }
    for (const c of was?.connections ?? []) if (c.gate && !r.connections.some((x) => x.to === c.to)) out.push(`The way into ${region(c.to)} is gone.`);
    // A district's waves dropped (compile/open/waves.ts, #212): they started a wave fight in every building of it.
    const waves = (x: typeof r | undefined) => !!x && (!!x.waves || x.beats.some((bt) => bt.beat === "waves"));
    if (waves(was) && !waves(r)) out.push(`Going indoors in ${region(r.id)} no longer starts a wave fight: its buildings are quiet now.`);
  }

  // Objects: a lock, what they are.
  for (const o of after.objects) {
    const was = before.objects.find((x) => x.id === o.id);
    if (!was) continue;
    const name = o.name || o.id;
    if (!same(was.gate, o.gate)) {
      if (o.gate?.kind === "quest") out.push(`${name} stays shut until you finish "${quest(o.gate.ref)}".`);
      else if (o.gate) out.push(`${name} is locked now: ${how(o.gate)}.`);
      else out.push(`${name} is no longer locked.`);
    }
    if (was.type !== o.type) out.push(`${name} is now something you can use where the mission asks you to.`);
    if (was.item && !o.item) out.push(`${name} no longer holds ${item(was.item)}.`);
  }

  // Companions: when they join.
  const comp = (s: GameSpec) => s.open?.life?.companions ?? [];
  for (const c of comp(after)) {
    const was = comp(before).find((x) => x.npc === c.npc);
    if (!was || was.after === c.after) continue;
    out.push(`${npc(c.npc)} can now join you after "${quest(c.after)}"${was.after ? `, not after "${quest(was.after)}"` : ""}: that is the mission in which you meet them.`);
  }

  // Groups: fighters that two groups shared.
  for (const f of after.factions ?? []) {
    const was = (before.factions ?? []).find((x) => x.id === f.id);
    const gone = (was?.members ?? []).filter((m) => !f.members.includes(m));
    if (!gone.length) continue;
    const keeper = (m: string) => (after.factions ?? []).find((x) => x.members.includes(m))?.name;
    for (const m of gone) out.push(`${plural(foe(m))} no longer fight for ${f.name}${keeper(m) ? `: they belong to ${keeper(m)} only` : ""}.`);
    if (!f.members.length) out.push(`${f.name} has no fighters left${f.turf.length ? `, and still holds ${f.turf.map(region).join(" and ")}` : ""}.`);
  }

  // A story key's other sources.
  for (const n of after.npcs) {
    const was = before.npcs.find((x) => x.id === n.id);
    for (const s of was?.shop ?? []) if (!n.shop.some((x) => x.item === s.item)) out.push(`${n.name || n.id} no longer sells ${item(s.item)}: the story hands it out.`);
  }
  for (const e of [...after.enemies, ...after.bosses]) {
    const was = [...before.enemies, ...before.bosses].find((x) => x.id === e.id);
    for (const d of was?.drops ?? []) if (!(e.drops ?? []).some((x) => x.item === d.item)) out.push(`${plural(e.name || e.id)} no longer drop ${item(d.item)}: the story hands it out.`);
  }
  // A block mined by hand now (compile/open/rundry.ts: what it drops came only from sources that run out).
  for (const b of after.blocks ?? []) {
    const was = (before.blocks ?? []).find((x) => x.id === b.id);
    if (!was || (was.tool === b.tool && was.tier === b.tier)) continue;
    const drops = b.drops.map((d) => item(d.item)).join(" and ");
    if (b.tool === "hand" || b.tier === 0) out.push(`${plural(b.name || b.id)} can now be gathered by hand${drops ? `, so you can always get ${drops}` : ""}.`);
  }
  if (!after.open) out.push(...endingLines(before, after));
  return out;
}

function endingLines(before: GameSpec, after: GameSpec): string[] {
  const out: string[] = [];
  const quoted = (texts: string[]) => texts.map((t) => `"${t}"`).join(" or ");
  const had = new Set(choiceNodes(before).offered);
  for (const at of choiceNodes(after).offered) {
    if (had.has(at)) continue;
    const node = after.dialogues.flatMap((d) => d.nodes.map((n) => ({ at: `${d.id}.${n.id}`, n }))).find((x) => x.at === at)!.n;
    out.push(`The player is now asked to choose: ${quoted(node.choices.map((c) => c.text))}.`);
  }
  for (const c of finalChoices(after)) {
    const was = finalChoices(before).find((x) => x.dialogue === c.dialogue && x.node === c.node);
    for (const o of c.options) if (o.ends && was?.options[o.index]?.dead) out.push(`Choosing "${o.text}" now ends the game with its own closing line.`);
  }
  return out;
}

/** How many top-level parts of two specs differ (regions, quests, objects ...), counted by id where the part is a list. */
export function changedPlaces(before: GameSpec, after: GameSpec): number {
  let n = 0;
  const a = before as unknown as Record<string, unknown>;
  const b = after as unknown as Record<string, unknown>;
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k];
    const y = b[k];
    if (Array.isArray(x) && Array.isArray(y)) {
      const len = Math.max(x.length, y.length);
      for (let i = 0; i < len; i++) if (JSON.stringify(x[i] ?? null) !== JSON.stringify(y[i] ?? null)) n++;
    } else if (JSON.stringify(x ?? null) !== JSON.stringify(y ?? null)) n++;
  }
  return n;
}
