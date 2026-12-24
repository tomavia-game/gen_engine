/**
 * Companions and crews against the story (issue #80, Fog and Rye: Tommy Shea, Krall's prisoner
 * until act 3, and Sal Moreno, first met in act 2, both joined after the first story mission;
 * the Moreno Crew's members were Krall gunmen and bruisers).
 *
 * - A companion joins no earlier than the first story mission that meets them: one they give,
 *   or whose stages talk to or escort them. Their `after` moves to that mission when it comes
 *   later in the story chain.
 * - An enemy kind belongs to one faction: a member another faction also lists stays with the
 *   hostile one (a gang, the law) and leaves the friendlier one (a crew).
 */
import type { Enemy, Faction, GameSpec, Quest } from "@gen/spec";
import { storyFoes, type StoryFoe } from "@gen/verify";
import { figureOf } from "../../../assets/figure";

type Fix = (m: string) => void;
const story = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";

/** Missions done before `id` is offered (what it requires, transitively), with itself. */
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

/** Whether a story mission meets this person: they give it, or a stage talks to or escorts them. */
const meets = (q: Quest, npc: string) => q.mission?.giver === npc || q.stages.some((st) => (st.objective.type === "talk" || st.objective.type === "escort") && st.objective.ref === npc);

export function settleCompanionTiming(spec: GameSpec, fix: Fix): void {
  const companions = spec.open?.life?.companions ?? [];
  if (!companions.length) return;
  const byId = new Map(spec.quests.map((q) => [q.id, q]));
  const chain = spec.quests.filter(story);
  for (const c of companions) {
    // The first story mission meeting them: one no other meeting mission comes before.
    const meeting = chain.filter((q) => meets(q, c.npc));
    const first = meeting.find((q) => !meeting.some((o) => o !== q && upTo(byId, q.id).has(o.id)));
    if (!first) continue;
    // Joining after `after`: fine when `first` is done by then.
    if (c.after && upTo(byId, c.after).has(first.id)) continue;
    fix(`companion ${c.npc}: joined after ${c.after || "the start"}, before the story meets them in ${first.id}; they join after ${first.id}`);
    c.after = first.id;
  }
}

const HOSTILE_FIRST: Record<string, number> = { gang: 0, law: 1 };

/** Words too common in a fighter's or a group's name to tie one to the other. */
const PLAIN_WORDS = new Set(["guard", "guards", "gang", "crew", "company", "gunner", "gunners", "soldier", "soldiers", "patrol", "squad", "boys", "band", "clan", "order", "city", "town"]);
const nameWords = (s: string) => new Set(s.toLowerCase().replace(/'s\b/g, "").split(/[^a-z]+/).filter((w) => w.length >= 4 && !PLAIN_WORDS.has(w)));
const shares = (a: Set<string>, b: Set<string>) => [...a].some((w) => b.has(w));

/**
 * Who a fighter belongs to, where the member lists put them on the wrong side (round C):
 * - A crew is the player's allies and is never hostile, so a kind a district spawns as a foe is not one of its
 *   members: every Shambler of a zombie city stood neutral because the friendly ferry crew listed it (#219). The
 *   kind leaves the crew (a crew may have no members) and is hostile again.
 * - The law holds lawmen. A member whose name ties it to a rival group and not to the law ("Iron Guard", the
 *   Iron Road Company's men, listed under the Sheriff's Posse) made every fight the story asks for a crime
 *   against the law (#241). It moves to that group; a law rank that named it answers with the rank below.
 * Runs before the shared-member settle, on the same three paths.
 */
export function settleFactionSides(spec: GameSpec, fix: Fix): void {
  const factions = spec.factions ?? [];
  const spawned = new Set(spec.regions.flatMap((r) => r.enemies.map((e) => e.enemy)));
  const kind = (id: string) => spec.enemies.find((e) => e.id === id);
  for (const f of factions) {
    if (f.kind !== "crew") continue;
    const foes = f.members.filter((m) => spawned.has(m));
    if (!foes.length) continue;
    f.members = f.members.filter((m) => !foes.includes(m));
    for (const m of foes) belong(spec, m);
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
      // A rank that sent this kind sends the kind of the rank below (the first rank: the law's weakest member).
      const ranks = [...law.ranks].sort((a, b) => a.stars - b.stars);
      for (const r of ranks) {
        if (r.enemy !== m) continue;
        const below = ranks.filter((x) => x.stars < r.stars && x.enemy !== m).pop()?.enemy ?? law.members[0] ?? "";
        r.enemy = below;
      }
      law.ranks = law.ranks.filter((r) => r.enemy);
      belong(spec, m);
      fix(`faction ${law.id}: ${m} is named for ${to[0]!.id}, not for the law; it belongs to ${to[0]!.id}${ranks.some((r) => r.enemy !== m) ? ", and the law's ranks no longer send it" : ""}`);
    }
  }
}

const LAW_LOOK = /\b(police(wo)?m[ae]n|police|cops?|officers?|patrol(wo)?m[ae]n|patrol|constables?|sheriffs?|deputy|deputies|marshals?|troopers?|swat|riot|watch(wo)?m[ae]n|guards?|sentr(y|ies)|enforcers?|wardens?|inspectors?|detectives?|agents?|soldiers?)\b/i;
const CREATURE_LOOK = /\b(creatures?|monsters?|beasts?|flames?|fire(ball)?s?|elementals?|demons?|imps?|swarms?|turrets?|zombies?|barrels?|drums?)\b/i;

export const looksLawful = (e: Enemy): boolean => LAW_LOOK.test(`${e.name} ${e.look.tags}`);

export function looksInhuman(e: Enemy): boolean {
  if (looksLawful(e)) return false;
  const species = figureOf(e.look.tags).species ?? figureOf(e.name).species;
  return species ? species !== "human" : CREATURE_LOOK.test(`${e.name} ${e.look.tags}`);
}

function belong(spec: GameSpec, id: string): void {
  const e = spec.enemies.find((x) => x.id === id);
  if (!e) return;
  const owner = (spec.factions ?? []).find((f) => f.members.includes(id));
  if (owner) e.faction = owner.id;
  else delete e.faction;
}

function officerOf(spec: GameSpec, law: Faction, gone: Enemy[]): Enemy {
  const pattern = [...gone].sort((a, b) => a.toughness + a.power - b.toughness - b.power).find((e) => looksLawful(e) && (figureOf(e.look.tags).species ?? "human") === "human");
  let id = `${law.id}_officer`;
  for (let n = 2; spec.enemies.some((e) => e.id === id); n++) id = `${law.id}_officer_${n}`;
  const name = `${law.name.slice(0, 32).trim()} Officer`;
  if (pattern) return { ...structuredClone(pattern), id, name, faction: law.id };
  return {
    id, name, archetype: "chaser", look: { tags: "police officer in a dark blue uniform with a cap and a badge" },
    toughness: 2, speed: 3, power: 2, aggression: 3, element: "none", flying: false, minion: "", drops: [], behavior: "", faction: law.id,
  };
}

export function settleLawFoes(spec: GameSpec, fix: Fix, canMakeOfficer = true): void {
  const asked = storyFoes(spec);
  const kind = (id: string) => spec.enemies.find((e) => e.id === id);
  for (const law of (spec.factions ?? []).filter((f) => f.kind === "law")) {
    const all = [...new Set([...law.members, ...law.ranks.map((r) => r.enemy), ...spec.enemies.filter((e) => e.faction === law.id).map((e) => e.id)])].filter((m) => kind(m));
    const leaves = all.filter((m) => asked.has(m) || looksInhuman(kind(m)!));
    if (!leaves.length) continue;
    const gone = new Set(leaves);
    const might = (m: string) => kind(m)!.toughness + kind(m)!.power;
    const stay = all.filter((m) => !gone.has(m)).sort((a, b) => might(a) - might(b));
    const first = [...law.ranks].sort((a, b) => a.stars - b.stars)[0]?.enemy ?? "";
    const needsOfficer = !stay.length || (gone.has(first) && might(stay[0]!) > might(first));
    if (needsOfficer && !canMakeOfficer) continue;
    let made = "";
    if (needsOfficer) {
      const officer = officerOf(spec, law, leaves.map((m) => kind(m)!));
      spec.enemies.push(officer);
      stay.unshift(officer.id);
      made = officer.id;
    }
    law.members = [...law.members.filter((m) => !gone.has(m)), ...(made ? [made] : [])];
    if (!law.members.length) law.members = [stay[0]!];
    const standIn = new Map<string, string>();
    let below = stay[0]!;
    for (const r of [...law.ranks].sort((a, b) => a.stars - b.stars)) {
      if (gone.has(r.enemy)) {
        if (!standIn.has(r.enemy)) standIn.set(r.enemy, below);
        r.enemy = below;
      } else if (r.enemy) below = r.enemy;
    }
    for (const m of leaves) {
      belong(spec, m);
      if (looksLawful(kind(m)!)) postStandIn(spec, m, standIn.get(m) ?? stay[0]!, asked.get(m) ?? []);
    }
    for (const q of spec.quests) keepEscapes(q, gone);
    const why = leaves.map((m) => `${m} (${asked.has(m) ? `the story asks the player to beat it in ${[...new Set(asked.get(m)!.map((x) => x.quest))].join(", ")}` : "not a person"})`);
    fix(`faction ${law.id}: ${why.join(", ")} left the law${made ? `; ${made} was made to answer its stars` : ""}`);
  }
}

function postStandIn(spec: GameSpec, from: string, to: string, uses: StoryFoe[]): void {
  const spawnsIt = (q: Quest, upTo: number) => q.stages.slice(0, upTo + 1).some((st) => (st.begin ?? []).some((a) => a.do === "spawn_enemy" && a.ref === from));
  if (uses.some((u) => u.by === "defeat" && !spawnsIt(spec.quests.find((q) => q.id === u.quest)!, u.stage))) return;
  const cleared = new Set(uses.filter((u) => u.by === "clear").map((u) => u.region));
  for (const r of spec.regions) {
    if (r.layout !== "top_open" || cleared.has(r.id)) continue;
    const had = r.enemies.find((e) => e.enemy === from);
    if (!had) continue;
    const same = r.enemies.find((e) => e.enemy === to && (e.when ?? "any") === (had.when ?? "any"));
    if (!same) had.enemy = to;
    else {
      same.weight = Math.min(10, same.weight + had.weight);
      r.enemies = r.enemies.filter((e) => e !== had);
    }
  }
}

function keepEscapes(q: Quest, gone: Set<string>): void {
  let fought = false;
  let starred = false;
  for (const st of q.stages) {
    const begin = st.begin ?? [];
    if (begin.some((a) => a.do === "add_wanted" && a.n > 0)) starred = true;
    if (st.objective.type === "escape") {
      if (fought && !starred) st.begin = [...begin, { do: "add_wanted", ref: "", n: 1, at: "", text: "" }];
      fought = false;
      starred = false;
    } else if (gone.has(st.objective.ref) || begin.some((a) => a.do === "spawn_enemy" && gone.has(a.ref))) fought = true;
  }
}

export function settleFactionMembers(spec: GameSpec, fix: Fix, canMakeOfficer = true): void {
  settleFactionSides(spec, fix);
  settleLawFoes(spec, fix, canMakeOfficer);
  const factions = spec.factions ?? [];
  const rank = (k: string) => HOSTILE_FIRST[k] ?? 2;
  // A kind only one group lists stays there. A kind the law names in its ranks stays with the law. Any other kind
  // several groups list goes to the most hostile kind of group
  // among them (a gang before the law before a crew: issue #80), and among groups of that same kind to the one with
  // the fewest members so far (ties: the first listed), so two gangs that wrote the same two kinds get one each and
  // neither is left holding turf with nobody (the round B courier city's Tide Crew).
  const lists = (m: string) => factions.filter((f) => f.members.includes(m));
  const count = new Map(factions.map((f) => [f.id, f.members.filter((m) => lists(m).length === 1).length]));
  const owner = new Map<string, string>();
  const shared = [...new Set(factions.flatMap((f) => f.members))].filter((m) => lists(m).length > 1);
  for (const m of shared) {
    // A kind a law group names in its ranks is the law's officer at that star: it stays with the law, and the
    // gangs that also list it lose it (a published courier city's two-star officers went to a gang by the rule
    // below, and hits on gang gunmen counted as crimes against the law by the same list read the other way).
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
    // A gang never ends with nobody: one whose every kind belongs elsewhere keeps its first kind, the kind stays
    // shared, and the check goes on reporting it (open.faction_shared_member) rather than a gang shipping empty.
    // (A crew that listed only a rival gang's men is emptied, as issue #80 decided.)
    if (gone.length === f.members.length && (f.kind === "gang" || f.kind === "raiders")) {
      fix(`faction ${f.id}: every kind it lists (${gone.join(", ")}) belongs to another group; it keeps ${gone[0]} so it is not left with nobody, and the kind stays shared`);
      gone = gone.slice(1);
      if (!gone.length) continue;
    }
    f.members = f.members.filter((m) => !gone.includes(m));
    for (const m of gone) belong(spec, m);
    fix(`faction ${f.id}: ${gone.join(", ")} belong to ${[...new Set(gone.map((m) => owner.get(m)))].join(", ")}; removed from its members`);
  }
}
