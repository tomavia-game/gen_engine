import type { GameSpec, Quest } from "@gen/spec";

type Fix = (m: string) => void;
const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";

function upTo(byId: Map<string, Quest>, id: string): Set<string> {
  const out = new Set<string>();
  const todo = [id];
  while (todo.length) {
    const x = todo.pop()!;
    if (out.has(x)) continue;
    out.add(x);
    for (const r of byId.get(x)?.mission?.requires ?? []) if (r.kind === "quest") todo.push(r.ref);
  }
  return out;
}

const meets = (q: Quest, npc: string) => q.mission?.giver === npc || q.stages.some((st) => (st.objective.type === "talk" || st.objective.type === "escort") && st.objective.ref === npc);

export function settleCompanionTiming(spec: GameSpec, fix: Fix): void {
  const companions = spec.open?.life?.companions ?? [];
  if (!companions.length) return;
  const byId = new Map(spec.quests.map((q) => [q.id, q]));
  const chain = spec.quests.filter(story);
  for (const c of companions) {
    const meeting = chain.filter((q) => meets(q, c.npc));
    const first = meeting.find((q) => !meeting.some((o) => o !== q && upTo(byId, q.id).has(o.id)));
    if (!first) continue;
    if (c.after && upTo(byId, c.after).has(first.id)) continue;
    fix(`companion ${c.npc}: joined after ${c.after || "the start"}, before the story meets them in ${first.id}; they join after ${first.id}`);
    c.after = first.id;
  }
}

const HOSTILE_FIRST: Record<string, number> = { gang: 0, law: 1 };

const PLAIN_WORDS = new Set(["guard", "guards", "gang", "crew", "company", "gunner", "gunners", "soldier", "soldiers", "patrol", "squad", "boys", "band", "clan", "order", "city", "town"]);
const nameWords = (s: string) => new Set(s.toLowerCase().replace(/'s\b/g, "").split(/[^a-z]+/).filter((w) => w.length >= 4 && !PLAIN_WORDS.has(w)));
const shares = (a: Set<string>, b: Set<string>) => [...a].some((w) => b.has(w));

export function settleFactionSides(spec: GameSpec, fix: Fix): void {
  const factions = spec.factions ?? [];
  const spawned = new Set(spec.regions.flatMap((r) => r.enemies.map((e) => e.enemy)));
  const kind = (id: string) => spec.enemies.find((e) => e.id === id);
  for (const f of factions) {
    if (f.kind !== "crew") continue;
    const foes = f.members.filter((m) => spawned.has(m));
    if (!foes.length) continue;
    f.members = f.members.filter((m) => !foes.includes(m));
    fix(`faction ${f.id}: ${foes.join(", ")} ${foes.length === 1 ? "is a foe the districts spawn" : "are foes the districts spawn"}, not the player's allies; removed from its members`);
  }
  const rivals = factions.filter((f) => f.kind === "gang" || f.kind === "raiders");
  for (const law of factions.filter((f) => f.kind === "law")) {
    const lawWords = nameWords(law.name);
    for (const m of [...law.members]) {
      const words = nameWords(kind(m)?.name ?? "");
      if (!words.size || shares(words, lawWords)) continue;
      const to = rivals.filter((r) => shares(words, nameWords(r.name)));
      if (to.length !== 1) continue;
      law.members = law.members.filter((x) => x !== m);
      if (!to[0]!.members.includes(m) && to[0]!.members.length < 6) to[0]!.members.push(m);
      const ranks = [...law.ranks].sort((a, b) => a.stars - b.stars);
      for (const r of ranks) {
        if (r.enemy !== m) continue;
        const below = ranks.filter((x) => x.stars < r.stars && x.enemy !== m).pop()?.enemy ?? law.members[0] ?? "";
        r.enemy = below;
      }
      law.ranks = law.ranks.filter((r) => r.enemy);
      fix(`faction ${law.id}: ${m} is named for ${to[0]!.id}, not for the law; it belongs to ${to[0]!.id}${ranks.some((r) => r.enemy !== m) ? ", and the law's ranks no longer send it" : ""}`);
    }
  }
}

export function settleFactionMembers(spec: GameSpec, fix: Fix): void {
  settleFactionSides(spec, fix);
  const factions = spec.factions ?? [];
  const rank = (k: string) => HOSTILE_FIRST[k] ?? 2;
  const lists = (m: string) => factions.filter((f) => f.members.includes(m));
  const count = new Map(factions.map((f) => [f.id, f.members.filter((m) => lists(m).length === 1).length]));
  const owner = new Map<string, string>();
  const shared = [...new Set(factions.flatMap((f) => f.members))].filter((m) => lists(m).length > 1);
  for (const m of shared) {
    const law = lists(m).find((f) => f.kind === "law" && (f.ranks ?? []).some((r) => r.enemy === m));
    if (law) {
      owner.set(m, law.id);
      count.set(law.id, count.get(law.id)! + 1);
      continue;
    }
    const best = Math.min(...lists(m).map((f) => rank(f.kind)));
    const pick = lists(m).filter((f) => rank(f.kind) === best).map((f, i) => ({ f, i })).sort((a, b) => count.get(a.f.id)! - count.get(b.f.id)! || a.i - b.i)[0]!.f;
    owner.set(m, pick.id);
    count.set(pick.id, count.get(pick.id)! + 1);
  }
  for (const f of factions) {
    let gone = f.members.filter((m) => owner.has(m) && owner.get(m) !== f.id);
    if (!gone.length) continue;
    if (gone.length === f.members.length && (f.kind === "gang" || f.kind === "raiders")) {
      fix(`faction ${f.id}: every kind it lists (${gone.join(", ")}) belongs to another group; it keeps ${gone[0]} so it is not left with nobody, and the kind stays shared`);
      gone = gone.slice(1);
      if (!gone.length) continue;
    }
    f.members = f.members.filter((m) => !gone.includes(m));
    fix(`faction ${f.id}: ${gone.join(", ")} belong to ${[...new Set(gone.map((m) => owner.get(m)))].join(", ")}; removed from its members`);
  }
}
