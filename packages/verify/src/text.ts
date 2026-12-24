/**
 * Player-facing text: required strings, length limits, duplicate names, hint
 * topics, and the protected-names hook.
 */
import { unknownPlaces } from "./places";
import { draftPromiseSentences, runPromiseSentences } from "./loop-promises";
import { OBJECTIVES, VEHICLE_WORDS, bossIsPerson, endsCutOff, plural, splitSentences, type GameSpec, type Issue, type LookRef } from "@gen/spec";
import type { Ctx, TextFinder } from "./context";
import { BASIC_MECHANICS } from "./refs";
import { forEachActionList } from "./view";
import { isFactRule } from "./facts";

export interface TextString {
  path: string;
  text: string;
  /** Must be non-empty. */
  required: boolean;
  max: number;
}

/** Every player-facing string in the spec, with its limit. Mirrors the schema's Text(max). */
export function collectText(spec: GameSpec): TextString[] {
  const out: TextString[] = [];
  const t = (path: string, text: string | undefined, max: number, required = false) => out.push({ path, text: text ?? "", required, max });
  const look = (path: string, l: LookRef | undefined) => { if (l) t(`${path}.tags`, l.tags, 160, true); };

  t("meta.title", spec.meta.title, 60, true);
  t("meta.tagline", spec.meta.tagline, 120, true);
  t("meta.synopsis", spec.meta.synopsis, 400, true);
  t("meta.tone", spec.meta.tone, 80, true);
  t("brief.loop", spec.brief.loop, 300, true);
  t("brief.fantasy", spec.brief.fantasy, 200, true);
  t("brief.twist", spec.brief.twist, 200, true);
  spec.brief.checklist.forEach((c, i) => t(`brief.checklist[${i}].text`, c.text, 160, true));
  t("player.name", spec.player.name, 40, true);
  look("player.look", spec.player.look);
  spec.weapons.forEach((w, i) => { t(`weapons[${i}].name`, w.name, 40, true); look(`weapons[${i}].look`, w.look); });
  spec.enemies.forEach((e, i) => { t(`enemies[${i}].name`, e.name, 40, true); look(`enemies[${i}].look`, e.look); });
  spec.bosses.forEach((b, i) => {
    const p = `bosses[${i}]`;
    t(`${p}.name`, b.name, 40, true); t(`${p}.title`, b.title, 60); t(`${p}.intro`, b.intro, 160); t(`${p}.defeat`, b.defeat, 160);
    look(`${p}.look`, b.look);
    b.phases.forEach((ph, pi) => t(`${p}.phases[${pi}].bark`, ph.bark, 120));
  });
  spec.npcs.forEach((n, i) => {
    const p = `npcs[${i}]`;
    t(`${p}.name`, n.name, 40, true); t(`${p}.role`, n.role, 60, true); look(`${p}.look`, n.look);
    t(`${p}.bible.personality`, n.bible.personality, 200, true); t(`${p}.bible.voice`, n.bible.voice, 200, true); t(`${p}.bible.wants`, n.bible.wants, 200, true);
    // L1 barks: what they call out as the player passes (small talk; optional, so never required).
    (n.barks ?? []).forEach((b, j) => t(`${p}.barks[${j}].text`, b.text, 100));
  });
  spec.items.forEach((it, i) => { t(`items[${i}].name`, it.name, 40, true); t(`items[${i}].desc`, it.desc, 140); look(`items[${i}].look`, it.look); });
  spec.upgrades.forEach((u, i) => { t(`upgrades[${i}].name`, u.name, 40, true); t(`upgrades[${i}].desc`, u.desc, 120, true); });
  spec.objects.forEach((o, i) => {
    t(`objects[${i}].name`, o.name, 40);
    if (o.type !== "portal") t(`objects[${i}].text`, o.text, 240, o.type === "sign");
    look(`objects[${i}].look`, o.look);
  });
  spec.regions.forEach((r, i) => {
    t(`regions[${i}].name`, r.name, 40, true); t(`regions[${i}].intro`, r.intro, 80);
    r.landmarks.forEach((l, li) => { t(`regions[${i}].landmarks[${li}].name`, l.name, 40, true); t(`regions[${i}].landmarks[${li}].tags`, l.tags, 120, true); });
  });
  spec.quests.forEach((q, i) => {
    t(`quests[${i}].title`, q.title, 50, true); t(`quests[${i}].desc`, q.desc, 200);
    q.stages.forEach((s, si) => t(`quests[${i}].stages[${si}].text`, s.text, 80, true));
  });
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    t(`dialogues[${di}].nodes[${ni}].text`, n.text, 280, true);
    n.choices.forEach((c, ci) => t(`dialogues[${di}].nodes[${ni}].choices[${ci}].text`, c.text, 80, true));
  }));
  forEachActionList(spec, (arr, path) => (arr as { do: string; text?: string }[]).forEach((a, i) => {
    const needs = a.do === "toast" || a.do === "banner" || a.do === "hint";
    // spawn_vehicle's text is its driver's enemy id, not words.
    if (needs || (a.text && a.do !== "spawn_vehicle")) t(`${path}[${i}].text`, a.text, 240, needs);
  }));
  // Open-world tables (absent in every other game).
  spec.vehicles?.forEach((v, i) => { t(`vehicles[${i}].name`, v.name, 40, true); look(`vehicles[${i}].look`, v.look); });
  spec.factions?.forEach((f, i) => t(`factions[${i}].name`, f.name, 40, true));
  spec.peds?.forEach((p, i) => {
    t(`peds[${i}].name`, p.name, 40); look(`peds[${i}].look`, p.look);
    (p.lines ?? []).forEach((l, j) => t(`peds[${i}].lines[${j}]`, l, 100));
  });
  spec.blocks?.forEach((b, i) => { t(`blocks[${i}].name`, b.name, 40, true); look(`blocks[${i}].look`, b.look); });
  // Fleshing out (docs/FLESHOUT.md): side jobs, property, animals, acts and endings. Optional content: an empty
  // string here is a plain-text warning the pipeline rebuilds, never a blocking error that could cost the story.
  spec.jobs?.forEach((j, i) => t(`jobs[${i}].name`, j.name, 40));
  spec.properties?.forEach((p, i) => t(`properties[${i}].name`, p.name, 40));
  spec.creatures?.forEach((c, i) => { t(`creatures[${i}].name`, c.name, 40); t(`creatures[${i}].look.tags`, c.look?.tags, 160); });
  spec.open?.story?.acts.forEach((a, i) => { t(`open.story.acts[${i}].title`, a.title, 40); t(`open.story.acts[${i}].intro`, a.intro, 160); });
  spec.open?.story?.endings.forEach((e, i) => { t(`open.story.endings[${i}].title`, e.title, 50); t(`open.story.endings[${i}].text`, e.text, 240); });
  spec.behaviors.forEach((b, bi) => b.states.forEach((s, si) => [...s.enter, ...s.tick].forEach((st, i) => {
    if (st.do === "say") t(`behaviors[${bi}].states[${si}].steps[${i}].text`, st.text, 120, true);
  })));
  t("win.text", spec.win.text, 240, true);
  t("lose.text", spec.lose.text, 240, true);
  t("text.goal", spec.text.goal, 200);
  spec.text.intro.forEach((s, i) => t(`text.intro[${i}]`, s, 200, true));
  spec.text.hints.forEach((h, i) => t(`text.hints[${i}].text`, h.text, 120, true));
  return out;
}

/** The protected-names hook: every hit is an error the repair stage must rewrite. */
export function checkText(strings: readonly { path: string; text: string }[], finder: TextFinder): Issue[] {
  const out: Issue[] = [];
  for (const s of strings) {
    if (!s.text) continue;
    for (const hit of finder(s.text)) {
      out.push({
        code: "text.protected_name", severity: "error", path: s.path,
        message: `This text names "${hit.match}", which belongs to an existing game or franchise${hit.note ? ` (${hit.note})` : ""}.`,
        hint: `Replace "${hit.match}" with an original name that fits the game.`,
      });
    }
  }
  return out;
}

export function checkTextRules(ctx: Ctx): void {
  const spec = ctx.spec;
  const strings = collectText(spec);
  for (const s of strings) {
    if (s.required && !s.text.trim()) ctx.add("text.empty", s.path, `This text is required but empty.`, `Write it (at most ${s.max} characters).`);
    if (s.text.length > s.max) ctx.add("text.too_long", s.path, `This text is ${s.text.length} characters; the limit is ${s.max}.`, `Shorten it to ${s.max} characters or fewer.`);
  }

  const tables: [string, { name: string }[]][] = [
    ["weapons", spec.weapons], ["enemies", spec.enemies], ["bosses", spec.bosses], ["npcs", spec.npcs],
    ["items", spec.items], ["upgrades", spec.upgrades], ["regions", spec.regions],
    ["quests", spec.quests.map((q) => ({ name: q.title }))],
    ["vehicles", spec.vehicles ?? []], ["factions", spec.factions ?? []], ["blocks", spec.blocks ?? []],
    ["jobs", spec.jobs ?? []], ["properties", spec.properties ?? []], ["creatures", spec.creatures ?? []],
  ];
  for (const [table, rows] of tables) {
    const seen = new Map<string, number>();
    rows.forEach((r, i) => {
      const k = r.name.trim().toLowerCase();
      if (!k) return;
      if (seen.has(k)) {
        ctx.add("text.duplicate_name", `${table}[${i}].${table === "quests" ? "title" : "name"}`,
          `"${r.name}" is also the name of ${table}[${seen.get(k)}]; players cannot tell them apart.`, `Give this entry a distinct name.`);
      } else seen.set(k, i);
    });
  }

  const abilities = new Set([...spec.player.abilities, ...spec.items.filter((i) => i.kind === "ability").map((i) => i.ref)]);
  forEachActionList(spec, (arr) => arr.forEach((a) => { if (a.do === "grant_ability") abilities.add(a.ref); }));
  spec.text.hints.forEach((h, i) => {
    if (BASIC_MECHANICS.has(h.about) || abilities.has(h.about)) return;
    ctx.add("text.hint_about", `text.hints[${i}].about`, `Hint about "${h.about}", which the player never has.`,
      `Use one of move, jump, attack, dash, interact, or an ability the player gets: ${[...abilities].join(", ") || "(none)"}.`);
  });

  if (ctx.options.textFinder) ctx.issues.push(...checkText(strings, ctx.options.textFinder));
}

/** Plain-text warnings (see plainTextIssues), run as the last static pass. */
export function checkPlainTextRules(ctx: Ctx): void {
  for (const p of plainTextIssues(ctx.spec)) ctx.add(p.code, p.path, p.message, p.hint);
}

/* ======================================================= plain, directive text */

/*
 * Plain-text checks: the text a player reads must tell them what to do. These
 * are warnings (a game with weak text is still playable); the pipeline runs
 * the same checks before verification, asks a model to rewrite what fails,
 * and finally rewrites what still fails from templates.
 */

export type TargetKind = "npc" | "item" | "boss" | "enemy" | "object" | "region" | "landmark" | "";

/** What an objective points at, with the names a player would read. */
export interface Target {
  kind: TargetKind;
  id: string;
  /** Display name of the target ("" when the objective has none, e.g. survive). */
  name: string;
  /** Region or landmark name where the target is; "" when the target is itself a place or the place is unknown. */
  place: string;
  /** Region id the target is in, when known. */
  region: string;
}

type Spec = GameSpec;
type Objective = Spec["quests"][number]["stages"][number]["objective"];

const regionName = (spec: Spec, id: string) => spec.regions.find((r) => r.id === id)?.name ?? "";
const landmarkOf = (spec: Spec, id: string) => {
  for (const r of spec.regions) {
    const l = r.landmarks.find((x) => x.id === id);
    if (l) return { landmark: l, region: r };
  }
  return null;
};

function placeOf(spec: Spec, region: string, at: string): string {
  const lm = at ? landmarkOf(spec, at) : null;
  return lm?.landmark.name || regionName(spec, region);
}

/** Where an item can first be found: a placed treasure, a chest, a shop, a giver, a drop. */
export function itemPlace(spec: Spec, itemId: string): { place: string; region: string } {
  for (const r of spec.regions) if (r.beats.some((b) => (b.beat === "treasure" || b.beat === "secret") && b.ref === itemId)) return { place: r.name, region: r.id };
  const obj = spec.objects.find((o) => o.item === itemId);
  if (obj) return { place: placeOf(spec, obj.region, obj.at), region: obj.region };
  const seller = spec.npcs.find((n) => n.shop.some((s) => s.item === itemId));
  if (seller) return { place: placeOf(spec, seller.region, seller.at), region: seller.region };
  for (const d of spec.dialogues) {
    const gives = d.nodes.some((n) => [...n.do, ...n.choices.flatMap((c) => c.do)].some((a) => a.do === "give_item" && a.ref === itemId));
    const owner = gives ? spec.npcs.find((n) => n.dialogue === d.id) : undefined;
    if (owner) return { place: placeOf(spec, owner.region, owner.at), region: owner.region };
  }
  // An open world: what many things drop or grow has no single place, and the player cannot go everywhere yet.
  if (spec.open) return openDropPlace(spec, itemId);
  const boss = spec.bosses.find((b) => b.drops.some((x) => x.item === itemId));
  const bossRegion = boss ? spec.regions.find((r) => r.boss === boss.id) : undefined;
  if (bossRegion) return { place: bossRegion.name, region: bossRegion.id };
  const dropper = spec.enemies.find((e) => e.drops.some((x) => x.item === itemId));
  const dropRegion = dropper ? spec.regions.find((r) => r.enemies.some((m) => m.enemy === dropper.id)) : undefined;
  if (dropRegion) return { place: dropRegion.name, region: dropRegion.id };
  return { place: "", region: "" };
}

/**
 * Where a dropped, mined or grown item is first in reach in an open world (round C, #218: "Find the Scrap in
 * Ferry Terminal" sent the player to the locked finale district, because the finale's boss drops Scrap and a
 * boss's drop was read before any other source, while wrecks and the start district's enemies give it at home).
 * Every source's district is a candidate: the blocks that drop it, the enemies that drop it, a boss last. The
 * home district wins, then a district no gate seals, then a sealed one; in one district a block or an enemy
 * comes before a boss. The player is never sent behind a lock for something found in front of it.
 */
function openDropPlace(spec: Spec, itemId: string): { place: string; region: string } {
  const home = spec.regions.find((r) => r.landmarks.some((l) => l.id === spec.open?.home))?.id ?? spec.regions[0]?.id ?? "";
  const sealed = new Set<string>();
  for (const r of spec.regions) for (const c of r.connections) if (c.gate && c.to !== r.id) sealed.add(c.to);
  const cands: { region: string; boss: boolean }[] = [];
  for (const b of spec.blocks ?? []) if (b.drops.some((d) => d.item === itemId)) for (const region of b.regions) cands.push({ region, boss: false });
  for (const e of spec.enemies) {
    if (!e.drops.some((x) => x.item === itemId)) continue;
    for (const r of spec.regions) if (r.enemies.some((m) => m.enemy === e.id)) cands.push({ region: r.id, boss: false });
  }
  for (const b of spec.bosses) {
    if (!b.drops.some((x) => x.item === itemId)) continue;
    const r = spec.regions.find((x) => x.boss === b.id);
    if (r) cands.push({ region: r.id, boss: true });
  }
  const order = new Map(spec.regions.map((r, i) => [r.id, i]));
  const rank = (c: { region: string; boss: boolean }) => (c.region === home ? 0 : sealed.has(c.region) ? 4 : 2) + (c.boss ? 1 : 0);
  const best = cands.filter((c) => order.has(c.region)).sort((a, b) => rank(a) - rank(b) || order.get(a.region)! - order.get(b.region)!)[0];
  const region = best ? spec.regions.find((r) => r.id === best.region) : undefined;
  return region ? { place: region.name, region: region.id } : { place: "", region: "" };
}

export function collectRegions(spec: Spec, itemId: string, n: number): Spec["regions"][number][] | null {
  if (spec.open || n < 2) return null;
  if (spec.npcs.some((x) => x.shop.some((s) => s.item === itemId)) || [...spec.enemies, ...spec.bosses].some((e) => e.drops.some((d) => d.item === itemId))) return null;
  const held = spec.regions.map((r) => ({
    r, k: r.beats.filter((b) => (b.beat === "treasure" || b.beat === "secret") && b.ref === itemId).length + spec.objects.filter((o) => o.region === r.id && o.item === itemId).length,
  })).filter((x) => x.k > 0);
  if (held.length < 2 || held[0]!.k >= n) return null;
  const out: Spec["regions"] = [];
  let sum = 0;
  for (const x of [...held].sort((a, b) => b.k - a.k)) {
    if (sum >= n) break;
    out.push(x.r);
    sum += x.k;
  }
  return sum >= n ? out : null;
}

function spawnedAt(spec: Spec, o: Objective): { place: string; region: string } | null {
  const at = spec.quests.flatMap((q) => q.stages).find((s) => s.objective === o)?.begin?.find((a) => a.do === "spawn_enemy" && a.ref === o.ref)?.at;
  if (!at) return null;
  const lm = landmarkOf(spec, at);
  if (lm) return { place: lm.landmark.name, region: lm.region.id };
  const r = spec.regions.find((x) => x.id === at);
  return r ? { place: r.name, region: r.id } : null;
}

/** The target and place of an objective, by the spec's own names. */
export function targetOf(spec: Spec, o: Objective): Target {
  const none: Target = { kind: "", id: "", name: "", place: "", region: "" };
  switch (o.type) {
    case "talk": {
      const n = spec.npcs.find((x) => x.id === o.ref);
      return n ? { kind: "npc", id: n.id, name: n.name, place: placeOf(spec, n.region, n.at), region: n.region } : none;
    }
    case "reach":
    case "clear": {
      const r = spec.regions.find((x) => x.id === o.ref);
      if (r) return { kind: "region", id: r.id, name: r.name, place: "", region: r.id };
      const lm = landmarkOf(spec, o.ref);
      return lm ? { kind: "landmark", id: lm.landmark.id, name: lm.landmark.name, place: lm.region.name, region: lm.region.id } : none;
    }
    case "collect":
    case "deliver": {
      const it = spec.items.find((x) => x.id === o.ref);
      if (!it) return none;
      // A delivery's place is where the recipient is: that is where the player must go.
      const to = o.type === "deliver" ? recipientOf(spec, o) : null;
      if (to?.place) return { kind: "item", id: it.id, name: it.name, place: to.place, region: to.region };
      const spread = o.type === "collect" ? collectRegions(spec, it.id, o.n) : null;
      if (spread) return { kind: "item", id: it.id, name: it.name, place: spread.length > 2 ? "" : spread[0]!.name, region: spread[0]!.id };
      const where = itemPlace(spec, it.id);
      return { kind: "item", id: it.id, name: it.name, place: where.place, region: where.region };
    }
    case "defeat": {
      const b = spec.bosses.find((x) => x.id === o.ref);
      if (b) {
        const r = spec.regions.find((x) => x.boss === b.id);
        return { kind: "boss", id: b.id, name: b.name, place: r?.name ?? "", region: r?.id ?? "" };
      }
      const e = spec.enemies.find((x) => x.id === o.ref);
      if (!e) return none;
      const spawned = spawnedAt(spec, o);
      if (spawned) return { kind: "enemy", id: e.id, name: e.name, ...spawned };
      const r = spec.regions.find((x) => x.enemies.some((m) => m.enemy === e.id));
      return { kind: "enemy", id: e.id, name: e.name, place: r?.name ?? "", region: r?.id ?? "" };
    }
    case "activate":
    case "defend": {
      const ob = spec.objects.find((x) => x.id === o.ref);
      return ob ? { kind: "object", id: ob.id, name: ob.name || ob.type.replace(/_/g, " "), place: placeOf(spec, ob.region, ob.at), region: ob.region } : none;
    }
    default:
      return none;
  }
}

/** Who receives a deliver objective's item ("" when the objective is not a delivery). */
export function recipientOf(spec: Spec, o: Objective): { name: string; place: string; region: string } {
  if (o.type !== "deliver" || !o.to) return { name: "", place: "", region: "" };
  const n = spec.npcs.find((x) => x.id === o.to);
  if (n) return { name: n.name, place: placeOf(spec, n.region, n.at), region: n.region };
  const ob = spec.objects.find((x) => x.id === o.to);
  return ob ? { name: ob.name || ob.type.replace(/_/g, " "), place: placeOf(spec, ob.region, ob.at), region: ob.region } : { name: "", place: "", region: "" };
}

const GENERIC_WORDS = new Set([
  "the", "and", "for", "with", "from", "into", "over", "under", "old", "new", "great", "little", "big", "small", "lost", "last", "first",
  "key", "keys", "door", "gate", "town", "city", "village", "cave", "caves", "hall", "halls", "room", "rooms", "tower", "peak", "road",
  "path", "house", "lord", "lady", "king", "queen", "sir", "mister", "miss", "of", "a", "an", "to", "in", "on", "at",
]);
const words = (s: string) => s.toLowerCase().replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);

/**
 * Whether a text mentions a name the way a player would recognise it: the
 * full name, or one of its distinctive words ("Brass" for "Brass Key").
 */
export function mentions(text: string, name: string): boolean {
  if (!name.trim()) return true;
  const t = ` ${words(text).join(" ")} `;
  const n = words(name);
  if (!n.length) return true;
  if (t.includes(` ${n.join(" ")} `)) return true;
  const distinctive = n.filter((w) => w.length >= 4 && !GENERIC_WORDS.has(w));
  const pool = distinctive.length ? distinctive : n.filter((w) => w.length >= 3);
  return pool.some((w) => t.includes(` ${w} `) || t.includes(` ${w}s `) || t.includes(` ${w}es `) || t.includes(` ${w}'s `) || (w.endsWith("s") && t.includes(` ${w.slice(0, -1)} `)) || (w.endsWith("y") && t.includes(` ${w.slice(0, -1)}ies `)));
}

/** Imperative verbs a quest title or tracker line may start with. */
export const OBJECTIVE_VERBS: ReadonlySet<string> = new Set([
  "find", "reach", "talk", "speak", "ask", "meet", "visit", "defeat", "beat", "stop", "destroy", "slay", "fight", "collect", "gather", "get",
  "take", "bring", "carry", "deliver", "return", "give", "open", "unlock", "light", "relight", "use", "activate", "ring", "press", "pull",
  "climb", "cross", "enter", "escape", "leave", "explore", "search", "follow", "go", "head", "travel", "survive", "clear", "defend",
  "protect", "guard", "save", "rescue", "free", "help", "fix", "repair", "build", "restore", "wake", "awaken", "catch", "chase", "steal",
  "sneak", "hide", "break", "smash", "cleanse", "heal", "plant", "grow", "water", "feed", "cook", "bake", "buy", "sell", "learn", "choose",
  "decide", "end", "win", "finish", "check", "power", "charge", "dive", "swim", "sail", "row", "fly", "glide", "run", "descend", "ascend",
  "drain", "burn", "seal", "close", "lower", "raise", "solve", "track", "hunt", "recover", "retrieve", "fetch", "report", "warn", "tell",
  "show", "lead", "guide", "escort", "kindle", "ignite", "extinguish", "mend", "tune", "play", "sing", "wind", "start", "survey",
  "audit", "count", "pay", "trade", "pick", "harvest", "dig", "mine", "shoot", "blast", "defuse", "disarm", "hack", "board", "outrun",
  "drive", "push", "lift", "post", "send", "mail", "unseal", "investigate", "inspect", "stock", "tend", "repel", "hold", "keep", "wipe",
]);

/** Verbs of the open-world objectives (gathering, crafting, driving, getting away), accepted in open worlds only. */
export const OPEN_OBJECTIVE_VERBS: ReadonlySet<string> = new Set([
  "chop", "make", "craft", "smelt", "forge", "place", "put", "set", "lose", "shake", "wreck", "ram", "grab", "race", "ride",
  "park", "cut", "have", "loot", "rob", "sabotage", "torch", "spray", "soak", "douse", "tail", "evade",
]);

/**
 * Verbs the engine itself writes or that name an objective (#115: "Tame an animal" was read as no verb).
 * Derived from the objective vocabulary and the vehicle words, so a new objective type cannot be forgotten:
 * every objective id that is a verb, every way to travel, and the first words of the engine's own step
 * phrases (`stepPhrase` in @gen/pipeline, the guide in @gen/sim). Accepted in open worlds only
 * (`startsWithVerb(text, true)`): a regional game never has these objectives.
 */
const NOT_VERBS = new Set(["choice", "job"]);
export const ENGINE_VERBS: ReadonlySet<string> = new Set([
  ...Object.keys(OBJECTIVES).filter((k) => !NOT_VERBS.has(k)),
  ...Object.values(VEHICLE_WORDS).map((v) => v.go),
  "talk", "find", "bring", "use", "decide", "take", "make", "follow", "finish", "catch", "feed", "press",
]);

export function startsWithVerb(text: string, open = false): boolean {
  const w = words(text)[0] ?? "";
  // The engine's own objective and vehicle verbs (race, craft, tail, discover, tame, ride, make) count only in an
  // open world, the only kind of game that has those objectives: in a regional game "Race Day" or "Make Haste" is
  // a title, not an instruction, and is checked as it was before the list existed (review of the tip, MAJOR 1).
  return OBJECTIVE_VERBS.has(w) || (open && (ENGINE_VERBS.has(w) || OPEN_OBJECTIVE_VERBS.has(w)));
}

/**
 * The names a stage line may carry, any one of them: its objective's target (`targetOf`), and for the three
 * open-world objectives a player cannot do without knowing what ("Craft what you need"), the thing made,
 * gathered or built. A gather line may name the block instead of what it drops ("Mine 8 Grimstone" for
 * Stone Chunks): that is what the player looks for. The other open-world objectives name a place or a
 * vehicle the engine's own instruction and the marker already give, and are not asked for here.
 */
export function stageTargetNames(spec: Spec, o: Objective): string[] {
  const t = targetOf(spec, o);
  if (t.name) return [t.name];
  if (o.type === "escort") return [spec.npcs.find((n) => n.id === o.ref)?.name ?? ""].filter(Boolean);
  const item = spec.items.find((i) => i.id === o.ref)?.name ?? "";
  const blocks = spec.blocks ?? [];
  if (o.type === "craft") return item ? [item] : [];
  if (o.type === "gather") return [item, ...blocks.filter((b) => b.id === o.ref || b.drops.some((d) => d.item === o.ref)).map((b) => b.name)].filter(Boolean);
  if (o.type === "build") return [blocks.find((b) => b.id === o.ref)?.name ?? ""].filter(Boolean);
  return [];
}

/**
 * The one rule for a model-written stage line: it starts with a verb and names its objective's target.
 * `plainTextIssues` reports a line that fails it and the pipeline's text pass replaces such a line with
 * the engine's phrase; both ask here, so the check and the repair cannot drift apart (a wider verb list
 * once made the repair keep lines it used to replace).
 */
export function stageLineFits(spec: Spec, stage: { text: string; objective: Objective }): boolean {
  if (!startsWithVerb(stage.text, !!spec.open)) return false;
  const names = stageTargetNames(spec, stage.objective);
  return !names.length || names.some((n) => mentions(stage.text, n));
}

const INTERJECTIONS = new Set([
  "oh", "ah", "aha", "ahh", "eh", "hm", "hmm", "hmmm", "huh", "um", "umm", "uh", "er", "erm", "well", "ooh", "oho", "wow", "whoa", "ha", "haha", "heh",
  "hey", "hello", "yes", "yeah", "yep", "nope", "okay", "alas", "oops", "psst", "shh", "tsk", "phew", "ugh", "bah", "pfft",
  "goodness", "gosh", "golly", "indeed", "right", "now", "there", "listen", "look", "see", "you", "again", "thank", "thanks",
  "please", "sure", "fine", "good", "great", "dear", "friend", "little", "one", "the", "it's", "what", "who", "why", "how", "this", "that",
  "and", "but", "are", "was", "all", "yes", "not", "too", "very", "just", "here", "come", "came", "back",
]);

/** Whether a spoken line carries no information: only interjections, one repeated word, or a fragment. */
export function isFiller(text: string): boolean {
  const w = words(text).map((x) => x.replace(/'s$/, ""));
  if (!w.length) return true;
  if (w.length >= 2 && new Set(w).size === 1) return true;
  const content = new Set(w.filter((x) => x.length >= 3 && !INTERJECTIONS.has(x)));
  return content.size < 2;
}

/** Ellipses and stammering ("W-what") that the house style forbids. */
export const TIC = /\.\.\.|…|\b([A-Za-z])-\1/i;

/** A step a conversation must explain because its owner gives or advances a quest. */
export interface QuestStep {
  quest: string;
  stage: number;
  text: string;
  target: Target;
  /** For deliver steps: who receives the item. */
  recipient: { name: string; place: string; region: string };
  /** The names a conversation giving this step must say: target, place, recipient (the giver's own location is left out). */
  names: string[];
}

/** The steps a conversation hands out: quests it starts, and the next stage after a talk stage with its owner. */
export function stepsGivenBy(spec: Spec, dialogueId: string): QuestStep[] {
  const d = spec.dialogues.find((x) => x.id === dialogueId);
  const owner = spec.npcs.find((n) => n.dialogue === dialogueId);
  if (!d) return [];
  const out: QuestStep[] = [];
  const add = (qi: number, si: number) => {
    const q = spec.quests[qi]!;
    let k = si;
    while (k < q.stages.length && q.stages[k]!.objective.type === "talk" && owner && q.stages[k]!.objective.ref === owner.id) k++;
    const s = q.stages[k];
    if (!s) return;
    const target = targetOf(spec, s.objective);
    if (!target.name) return;
    const recipient = recipientOf(spec, s.objective);
    const here = owner ? placeOf(spec, owner.region, owner.at) : "";
    const names = [...new Set([target.name, target.place, recipient.name].filter((n) => n && n !== here && n !== owner?.name))];
    if (!out.some((x) => x.quest === q.id && x.stage === k)) out.push({ quest: q.id, stage: k, text: s.text, target, recipient, names });
  };
  const started = new Set<string>();
  for (const n of d.nodes) for (const a of [...n.do, ...n.choices.flatMap((c) => c.do)]) if (a.do === "start_quest") started.add(a.ref);
  spec.quests.forEach((q, qi) => {
    if (started.has(q.id)) add(qi, 0);
    if (owner) q.stages.forEach((s, si) => {
      if (s.objective.type === "talk" && s.objective.ref === owner.id && si + 1 < q.stages.length) add(qi, si + 1);
    });
  });
  return out;
}

/** What the win condition requires, as names a goal sentence must mention (any one is enough). */
export function winNames(spec: Spec): string[] {
  const w = spec.win;
  const names: string[] = [];
  if (w.kind === "boss") names.push(spec.bosses.find((b) => b.id === w.ref)?.name ?? "");
  const q = w.kind === "quest" ? spec.quests.find((x) => x.id === w.ref) : spec.quests.find((x) => x.main);
  if (q) {
    const last = q.stages[q.stages.length - 1];
    if (last) names.push(targetOf(spec, last.objective).name);
    for (const s of q.stages) if (s.objective.type === "defeat" && spec.bosses.some((b) => b.id === s.objective.ref)) names.push(targetOf(spec, s.objective).name);
  }
  if (w.kind === "survive") names.push("survive");
  return [...new Set(names.filter(Boolean))];
}

/** Soft length limits for text read during play (the schema's hard limits are larger). */
export const PLAIN_LIMITS = { dialogue: 200, intro: 160, stage: 70, questTitle: 44, feedback: 90, goal: 160, bark: 90, call: 120, ending: 200 } as const;

/** A sentence that says the player accused, or must accuse, someone. */
const ACCUSE_ACT = /\baccus(e|ed|es|ing|ation)\b/i;
export function accusingSentences(text: string): string[] {
  return (text.match(/[^.!?]+[.!?]*/g) ?? []).map((x) => x.trim()).filter((x) => ACCUSE_ACT.test(x));
}
/** The game asks the player to name someone: a `choice` stage in a quest, or a win decided by a flag. */
export function holdsAccusation(spec: Spec): boolean {
  return spec.win.kind === "flag" || spec.quests.some((q) => q.stages.some((st) => st.objective.type === "choice"));
}

export type PlainCode =
  | "text.goal_missing" | "text.goal_vague" | "text.quest_giver_vague" | "text.shop_vague" | "text.filler_line"
  | "text.no_verb" | "text.region_intro" | "text.wordy" | "text.small_talk" | "text.cut_off" | "text.no_such_move" | "text.sign_repeats_banner" | "text.double_toast" | "text.self_named" | "text.foe_directions" | "text.unknown_place" | "text.xp_promise" | "text.run_promise" | "text.draft_promise" | "text.ending_act";

export interface PlainIssue {
  code: PlainCode;
  path: string;
  message: string;
  hint: string;
}

/** Every plain-text problem in a spec. Pure; used by verify's text pass and by the pipeline before verification. */
export function plainTextIssues(spec: Spec): PlainIssue[] {
  const out: PlainIssue[] = [];
  const add = (code: PlainCode, path: string, message: string, hint: string) => out.push({ code, path, message, hint });
  const quote = (xs: string[]) => xs.map((n) => `"${n}"`).join(" or ");

  // The goal names what winning requires.
  const goal = spec.text.goal.trim();
  const need = winNames(spec);
  if (!goal) add("text.goal_missing", "text.goal", "The game has no goal sentence.", `Write one plain sentence saying what the player must achieve${need.length ? `, naming ${quote(need)}` : ""}.`);
  else if (need.length && !need.some((n) => mentions(goal, n))) add("text.goal_vague", "text.goal", `The goal "${goal}" does not name what winning requires (${quote(need)}).`, `Rewrite it as one plain sentence that names ${quote(need)}.`);
  else if (goal.length > PLAIN_LIMITS.goal) add("text.wordy", "text.goal", `The goal is ${goal.length} characters.`, `Keep it under ${PLAIN_LIMITS.goal} characters.`);
  spec.text.intro.forEach((l, i) => {
    if (TIC.test(l)) add("text.filler_line", `text.intro[${i}]`, `Intro line ${i + 1} trails off or stammers: "${l}".`, "Write a full, plain sentence without ellipses.");
    else if (l.length > PLAIN_LIMITS.intro) add("text.wordy", `text.intro[${i}]`, `Intro line ${i + 1} is ${l.length} characters.`, `Keep each intro line under ${PLAIN_LIMITS.intro} characters.`);
  });

  // Quest titles and tracker lines are imperatives that name their target.
  const open = !!spec.open;
  spec.quests.forEach((q, qi) => {
    // An open-world mission's title is its name on the offer card, beside the engine's instruction.
    const named = open && !!q.mission;
    if (!named && !startsWithVerb(q.title)) add("text.no_verb", `quests[${qi}].title`, `Quest title "${q.title}" is not an instruction.`, "Start with a verb and name what the quest is for, e.g. \"Relight the Great Beacon\".");
    else if (q.title.length > PLAIN_LIMITS.questTitle) add("text.wordy", `quests[${qi}].title`, `Quest title "${q.title}" is long.`, `Keep it under ${PLAIN_LIMITS.questTitle} characters.`);
    q.stages.forEach((s, si) => {
      const t = targetOf(spec, s.objective);
      const p = `quests[${qi}].stages[${si}].text`;
      const name = stageTargetNames(spec, s.objective)[0] ?? "";
      const where = `${name ? ` "${name}"` : ""}${t.place ? ` and the place "${t.place}"` : ""}`;
      if (!startsWithVerb(s.text, open)) add("text.no_verb", p, `Stage line "${s.text}" does not start with a verb.`, `Start with a verb and name${where || " the target"}.`);
      else if (!stageLineFits(spec, s)) add("text.no_verb", p, `Stage line "${s.text}" does not name its target "${name}".`, `Name${where}.`);
      else if (s.text.length > PLAIN_LIMITS.stage) add("text.wordy", p, `Stage line "${s.text}" is long.`, `Keep it under ${PLAIN_LIMITS.stage} characters.`);
    });
  });

  // Conversations: quest-givers name target and place, shopkeepers name what they sell, no filler lines.
  spec.dialogues.forEach((d, di) => {
    const owner = spec.npcs.find((n) => n.dialogue === d.id);
    const all = d.nodes.map((n) => n.text).join(" ");
    const who = owner?.name ?? d.id;
    for (const st of stepsGivenBy(spec, d.id)) {
      const names = st.names;
      const missing = names.filter((n) => !mentions(all, n));
      if (missing.length) add("text.quest_giver_vague", `dialogues[${di}]`, `${who} gives the step "${st.text}" but never says ${quote(missing)}.`, `In ${who}'s first line, say the step plainly with these names: ${names.map((n) => `"${n}"`).join(", ")}.`);
    }
    if (owner?.shop.length) {
      const sold = owner.shop.map((s) => spec.items.find((i) => i.id === s.item)?.name ?? "").filter(Boolean);
      if (sold.length && !sold.some((n) => mentions(all, n))) add("text.shop_vague", `dialogues[${di}]`, `${who} runs a shop but never names what is sold (${sold.map((s) => `"${s}"`).join(", ")}).`, `Have ${who} say what they sell by name and what each thing does.`);
    }
    const seen = new Set<string>();
    d.nodes.forEach((n, ni) => {
      if (n.who === "player") return;
      const p = `dialogues[${di}].nodes[${ni}].text`;
      const key = words(n.text).join(" ");
      if (isFiller(n.text)) add("text.filler_line", p, `"${n.text}" says nothing the player can use.`, "Replace it with a line that tells the player something: the next step, a direction, a warning or what is sold.");
      else if (TIC.test(n.text)) add("text.filler_line", p, `"${n.text}" trails off or stammers.`, "Write it as full, plain sentences without ellipses or stammering.");
      else if (seen.has(key)) add("text.filler_line", p, `"${n.text}" repeats an earlier line of this conversation.`, "Say something new and useful instead.");
      else if (n.text.length > PLAIN_LIMITS.dialogue) add("text.wordy", p, `This line is ${n.text.length} characters.`, `Keep dialogue lines under ${PLAIN_LIMITS.dialogue} characters.`);
      seen.add(key);
    });
  });

  // Region banners: the name, plus at most one plain line.
  spec.regions.forEach((r, ri) => {
    if (r.intro && !r.intro.toLowerCase().startsWith(r.name.toLowerCase())) add("text.region_intro", `regions[${ri}].intro`, `The banner for ${r.name} does not start with its name: "${r.intro}".`, `Write "${r.name}: <one plain line about what is here>".`);
  });

  // Toasts and banners stay short; a call (M1) is one plain line.
  forEachActionList(spec, (arr, path) => (arr as { do: string; text?: string }[]).forEach((a, i) => {
    const len = (a.text ?? "").length;
    const p = `${path}[${i}].text`;
    if ((a.do === "toast" || a.do === "banner") && len > PLAIN_LIMITS.feedback) add("text.wordy", p, `This ${a.do} is ${len} characters.`, `Keep ${a.do}s under ${PLAIN_LIMITS.feedback} characters.`);
    if (a.do === "call" && a.text) {
      if (TIC.test(a.text)) add("text.filler_line", p, `The call "${a.text}" trails off or stammers.`, "Write it as one full, plain sentence without ellipses or stammering.");
      else if (isFiller(a.text)) add("text.filler_line", p, `The call "${a.text}" says nothing the player can use.`, "Say what happened or what the caller wants, in one plain line.");
      else if (len > PLAIN_LIMITS.call) add("text.wordy", p, `This call is ${len} characters.`, `Keep a call under ${PLAIN_LIMITS.call} characters: one plain line.`);
    }
  }));

  // Lines cut short: ending on "the", "of", "against a" or a title ("the Room of Mr.") means a clip or a dropped sentence broke them.
  const cut = (path: string, text: string, what: string) => {
    if (endsCutOff(text)) add("text.cut_off", path, `${what} "${text}" ends mid-phrase.`, "Finish the sentence, or end it before the last phrase.");
  };
  cut("text.goal", spec.text.goal, "The goal");
  spec.text.intro.forEach((l, i) => cut(`text.intro[${i}]`, l, `Intro line ${i + 1}`));
  spec.quests.forEach((q, qi) => cut(`quests[${qi}].title`, q.title, "Quest title"));
  spec.regions.forEach((r, ri) => {
    const shown = r.intro.toLowerCase().startsWith(r.name.toLowerCase()) ? r.intro : `${r.name}: ${r.intro}`;
    const name = cutPlaceName(spec, shown, 80);
    if (name) add("text.cut_off", `regions[${ri}].intro`, `Banner "${r.intro}" ends inside the name "${name}".`, "End the banner at its last whole sentence.");
  });
  cut("win.text", spec.win.text, "The win text");
  cut("lose.text", spec.lose.text, "The lose text");
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    cut(`dialogues[${di}].nodes[${ni}].text`, n.text, "This line");
    n.choices.forEach((c, ci) => cut(`dialogues[${di}].nodes[${ni}].choices[${ci}].text`, c.text, "The choice"));
  }));

  // Moves the game does not have: "jump" in a top-view game whose player cannot vault (the dodge is a roll).
  if (!canJump(spec)) {
    const say = (path: string, text: string) => {
      if (saysJump(spec, text)) add("text.no_such_move", path, `"${text}" tells the player to jump, but this top-view game has no jump.`, "Say dodge or roll (the dash button) instead of jump.");
    };
    spec.bosses.forEach((b, bi) => b.phases.forEach((ph, pi) => say(`bosses[${bi}].phases[${pi}].bark`, ph.bark)));
    spec.text.hints.forEach((h, i) => say(`text.hints[${i}].text`, h.text));
    spec.objects.forEach((o, i) => { if (o.text) say(`objects[${i}].text`, o.text); });
    spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => say(`dialogues[${di}].nodes[${ni}].text`, n.text)));
  }
  // A sign that repeats its region's banner word for word adds nothing.
  spec.objects.forEach((o, i) => {
    const r = spec.regions.find((x) => x.id === o.region);
    if (o.type !== "sign" || !o.text || !r?.intro) return;
    if (signRepeatsBanner(o.text, r.intro, r.name)) add("text.sign_repeats_banner", `objects[${i}].text`, `The sign "${o.text}" repeats the banner of ${r.name}.`, "Say something the banner does not: a direction, a warning or what is nearby.");
  });

  // Who says what (#70): nobody sends the player to themselves; a foe does not give directions.
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => {
    const speaker = spec.npcs.find((x) => x.id === n.who) ?? (n.who === "player" ? undefined : spec.npcs.find((x) => x.dialogue === d.id));
    if (!speaker || n.who === "player") return;
    const p = `dialogues[${di}].nodes[${ni}].text`;
    if (selfNamedSentences(n.text, speaker.name).length) add("text.self_named", p, `${speaker.name} speaks of themselves as someone else: "${n.text}".`, "In their own mouth: \"talk to me\", \"I wait at ...\", or leave it out.");
    else if (isFoe(spec, speaker.id) && foeDirections(n.text).length) add("text.foe_directions", p, `${speaker.name} is against the player but gives directions: "${n.text}".`, "A rival, boss or hostile character threatens or taunts in the first person; directions come from friends.");
  }));

  // Places the game does not have (#120): "Stand at the Accuse Altar" with no altar anywhere.
  const nowhere = (path: string, text: string) => {
    const gone = unknownPlaces(spec, text);
    if (gone.length) add("text.unknown_place", path, `"${text}" names ${gone.map((g) => `"${g}"`).join(", ")}, which the game does not have.`, "Name a place, person or thing the game has, or leave the place out.");
  };
  spec.text.intro.forEach((l, i) => nowhere(`text.intro[${i}]`, l));
  spec.regions.forEach((r, i) => { if (r.intro) nowhere(`regions[${i}].intro`, r.intro); });
  spec.dialogues.forEach((d, di) => d.nodes.forEach((n, ni) => nowhere(`dialogues[${di}].nodes[${ni}].text`, n.text)));
  spec.objects.forEach((o, i) => { if (o.type === "sign" && o.text) nowhere(`objects[${i}].text`, o.text); });

  // Experience comes only from defeating enemies (sim logic/progression.ts): no item gives it (round B, Straw Sentinel).
  spec.items.forEach((it, i) => {
    if (it.desc && XP_PROMISE.test(it.desc)) add("text.xp_promise", `items[${i}].desc`, `${it.name}'s text "${it.desc}" says picking it up gives experience or a level-up; experience comes only from defeating enemies.`, "Say what the item really does (its kind), or nothing about levels.");
  });
  const told = (path: string, text: string) => {
    if (xpPromiseSentences(spec, text).length) add("text.xp_promise", path, `"${text}" says collecting an item levels the player up; experience comes only from defeating enemies.`, "Say that defeating enemies levels the player up, or leave levels out.");
  };
  told("meta.synopsis", spec.meta.synopsis ?? "");
  told("meta.tagline", spec.meta.tagline ?? "");
  spec.text.intro.forEach((l, i) => told(`text.intro[${i}]`, l));

  // An ending that names an act no step holds (#272: "You accused Nell Ashby" in a game won by reaching a table).
  if (!spec.open && !holdsAccusation(spec)) {
    for (const [path, text] of [["win.text", spec.win.text ?? ""], ["lose.text", spec.lose.text ?? ""]] as const) {
      if (accusingSentences(text).length) add("text.ending_act", path, `"${text}" speaks of accusing someone; no step of the game asks the player to name anyone.`, "Say what the player did to end the game (the last step of the main quest), and nothing about an accusation.");
    }
  }

  // Loops the engine does not run (round C, Fox Fold): other rooms on a new run; a draft after every room.
  const loopLines: [string, string][] = [
    ["text.goal", spec.text.goal], ["meta.synopsis", spec.meta.synopsis ?? ""], ["meta.tagline", spec.meta.tagline ?? ""],
    ...spec.text.intro.map((l, i): [string, string] => [`text.intro[${i}]`, l]),
    ...spec.text.hints.map((h, i): [string, string] => [`text.hints[${i}].text`, h.text]),
    ...spec.regions.map((r, i): [string, string] => [`regions[${i}].intro`, r.intro ?? ""]),
    ...spec.objects.map((o, i): [string, string] => [`objects[${i}].text`, o.text ?? ""]),
    ...spec.items.map((it, i): [string, string] => [`items[${i}].desc`, it.desc ?? ""]),
    ...spec.dialogues.flatMap((d, di) => d.nodes.map((n, ni): [string, string] => [`dialogues[${di}].nodes[${ni}].text`, n.text])),
  ];
  for (const [path, text] of loopLines) {
    if (!text) continue;
    // #220: a game with run worlds does rebuild the rooms for a new run (meta.runs), so the promise is true.
    if (!spec.meta.runs && runPromiseSentences(text).length) add("text.run_promise", path, `"${text}" says the rooms differ on a new run; every run is the same world.`, "Say that a run starts over from the beginning, in the same rooms.");
    if (draftPromiseSentences(spec, text).length) add("text.draft_promise", path, `"${text}" promises a choice after every room or fight; the draft of three opens on a level-up.`, "Say that the player picks one when they level up.");
  }

  // One event, one toast: a rule on a stage's completion that toasts while the stage's own `then` toasts too.
  for (const d of doubleToasts(spec)) add("text.double_toast", d.path, `"${d.text}" shows in the same moment as the stage's own "${d.stageText}".`, "Keep one toast for the event: drop this one or the stage's.");

  plainOpenText(spec, add);
  return out;
}

const SELF_ME = /\bthat(?:'s|’s| is) me\b/i;
const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Sentences in which a speaker names themselves as someone else: "That is me", "Rumble waits here", "Talk to Brakka at ...". */
export function selfNamedSentences(text: string, ownName: string): string[] {
  const name = ownName.trim().replace(/^the\s+/i, "");
  const n = name ? escapeRe(name) : "";
  const third = n ? new RegExp(`(?:^|\\s)(?:the\\s+)?${n}\\s+(?:waits|is waiting|will be waiting)\\b|\\b(?:talk to|speak to|speak with|meet|visit|find|see)\\s+(?:the\\s+)?${n}\\b`, "i") : null;
  return splitSentences(text).filter((x) => SELF_ME.test(x) || (!!third && third.test(x)));
}

/** The engine's own direction lines ("Head on to ... next", "... is the last stop"): wrong in a foe's mouth. */
const DIRECTIONS = /^(?:\W*\w+[.!]\s*)?head on to\b|\bis the last stop\b|^you have come a long way\b/i;
export function foeDirections(text: string): string[] {
  return splitSentences(text).filter((x) => DIRECTIONS.test(x));
}

/**
 * A character set against the player: a boss in person (same id or name as a boss), the open
 * world's rival, or a member of a hostile faction, the law, or the rival's or a boss-person's faction.
 */
export function isFoe(spec: Spec, npcId: string): boolean {
  const npc = spec.npcs.find((n) => n.id === npcId);
  if (!npc) return false;
  const bossPeople = spec.npcs.filter((n) => spec.bosses.some((b) => bossIsPerson(b, [n])));
  if (bossPeople.some((n) => n.id === npc.id)) return true;
  const rival = spec.open?.story?.rival ?? "";
  if (rival && rival === npc.id) return true;
  const f = npc.faction ?? "";
  if (!f) return false;
  if ((spec.factions ?? []).some((x) => x.id === f && x.attitude === "hostile")) return true;
  if (spec.open?.wanted?.faction === f) return true;
  // A gang at war with a faction friendly to the player.
  const friendly = new Set((spec.factions ?? []).filter((x) => x.attitude === "friendly").map((x) => x.id));
  if ((spec.factions ?? []).some((x) => x.id === f && x.rivals.some((r) => friendly.has(r)))) return true;
  const foeFactions = [...bossPeople, ...spec.npcs.filter((n) => n.id === rival)].map((n) => n.faction ?? "").filter(Boolean);
  return foeFactions.includes(f);
}

/** Words that tie something to experience or levelling up. */
export const XP_PROMISE = /\b(level(?:s|ing)? up|level[- ]?ups?|level bar|xp bar|experience|xp)\b/i;
const PICKS = /\b(collect(?:s|ing|ed)?|pick(?:s|ing)? up|gather(?:s|ing)?|scoop(?:s|ing)? up|grab(?:s|bing)?)\b/i;

/** Sentences that tie picking up one of the game's items to experience or levelling up. */
export function xpPromiseSentences(spec: Spec, text: string): string[] {
  const names = spec.items.map((i) => i.name).filter((n) => n.trim().length >= 3);
  return splitSentences(text).filter((s) => XP_PROMISE.test(s) && PICKS.test(s) && names.some((n) => namesPhrase(s, n) || namesPhrase(s, plural(n))));
}

/** Rule toasts that fire on the same stage completion as a toast in that stage's `then` (`quest_stage` is 1-based). */
export function doubleToasts(spec: Spec): { path: string; text: string; stageText: string }[] {
  const out: { path: string; text: string; stageText: string }[] = [];
  spec.rules.forEach((r, ri) => {
    if (r.on !== "quest_stage" || r.n < 1) return;
    const stage = spec.quests.find((q) => q.id === r.ref)?.stages[r.n - 1];
    const own = stage?.then.find((a) => a.do === "toast" && a.text);
    if (!own) return;
    r.do.forEach((a, ai) => { if (a.do === "toast" && a.text) out.push({ path: `rules[${ri}].do[${ai}].text`, text: a.text, stageText: own.text }); });
  });
  return out;
}

const JUMP = /\bjump(s|ed|ing)?\b/i;

/** The text with every name of the spec's own things blanked out, so "Jump Boots" or "Jumping Jack" never count as the verb. */
export function maskNames(spec: Spec, text: string): string {
  const names = namedEntities(spec).filter((e) => e.kind !== "quest").map((e) => e.name).filter((n) => JUMP.test(n)).sort((a, b) => b.length - a.length);
  let out = text;
  for (const n of names) out = out.split(n).join(" ".repeat(n.length));
  return out;
}

/** "jump" as a bare verb outside the spec's names. */
export function saysJump(spec: Spec, text: string): boolean {
  return JUMP.test(maskNames(spec, text));
}

/** A sentence about getting out of an attack's way ("Jump out of the way when I slam"), not about crossing something a roll cannot cross. */
export const DODGE_CONTEXT = /\b(out of the way|aside|away|clear|dodge|avoid|when (?:i|it|he|she|they)\b|slam|attack|swing|shockwave|wave|charge|bomb|blast|beam|strike|stomp|claw|bite|shot|fire)\b/i;
export const CROSSING = /\b(pit|gap|chasm|ledge|spikes?|hole|platform|wall|fence|river|water|lava|across|onto|up)\b/i;
/** Side view always jumps; in top view only the vault ability (held or gained from an item) is a jump. */
export function canJump(spec: Spec): boolean {
  if (spec.meta.view !== "top") return true;
  return spec.player.abilities.includes("vault") || spec.items.some((i) => i.kind === "ability" && i.ref === "vault");
}

const normLine = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** The sentences of a banner's line ("Name: line") that a sign says again word for word. */
export function bannerSentences(sign: string, banner: string, region: string): string[] {
  const line = banner.replace(new RegExp(`^\\s*${region.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*:\\s*`, "i"), "");
  const said = new Set(splitSentences(line).map(normLine).filter(Boolean));
  return splitSentences(sign).filter((x) => said.has(normLine(x)));
}
export const signRepeatsBanner = (sign: string, banner: string, region: string) => bannerSentences(sign, banner, region).length > 0;

/** Words that make a sentence an instruction: an imperative verb first, or "you need to" and the like. */
const ASKS = /\byou(?:'ll| will)? (?:need|have|must|should|gotta|got) to\b|\byou must\b/i;

/** Names the player could be sent to or after: every place, person, item, enemy and boss of the game. */
function sendableNames(spec: Spec): string[] {
  return [...new Set(namedEntities(spec).filter((e) => e.kind !== "quest").map((e) => e.name).filter((n) => normName(n).length >= 3))];
}

/**
 * The text the fleshing-out round added (docs/FLESHOUT.md): barks, bystander lines, notes, acts and
 * endings. Barks and bystander lines are small talk: one that gives an instruction naming a place,
 * person or thing is reported (`text.small_talk`), because a step told only there is a step most
 * players never hear; the engine and the givers tell the player what to do. Act intros follow
 * writing-briefings and endings writing-endings: full, plain sentences.
 */
function plainOpenText(spec: Spec, add: (code: PlainCode, path: string, message: string, hint: string) => void): void {
  const names = sendableNames(spec);
  const open = !!spec.open;
  const smallTalk = (path: string, text: string, who: string) => {
    if (!text.trim() || isFiller(text)) {
      add("text.filler_line", path, `${who} says "${text}", which tells the player nothing.`, "Write one short line about the place, the person or what just happened, or leave it out.");
      return;
    }
    if (TIC.test(text)) {
      add("text.filler_line", path, `${who}'s line "${text}" trails off or stammers.`, "Write it as a full, plain sentence without ellipses or stammering.");
      return;
    }
    const instructs = sentencesOf(text).some((s) => (startsWithVerb(s, open) || ASKS.test(s)) && names.some((n) => namesPhrase(s, n)));
    if (instructs) add("text.small_talk", path, `${who}'s line "${text}" gives an instruction, but small talk is easy to miss and is never where a step is told.`, "Make it small talk about the place or the person (no instruction); the giver's dialogue and the mission tracker tell the player what to do.");
    else if (text.length > PLAIN_LIMITS.bark) add("text.wordy", path, `${who}'s line is ${text.length} characters.`, `Keep barks and bystander lines under ${PLAIN_LIMITS.bark} characters.`);
  };
  spec.npcs.forEach((n, i) => (n.barks ?? []).forEach((b, j) => smallTalk(`npcs[${i}].barks[${j}].text`, b.text, n.name)));
  (spec.peds ?? []).forEach((p, i) => (p.lines ?? []).forEach((l, j) => smallTalk(`peds[${i}].lines[${j}]`, l, p.name || "A bystander")));

  // Notes (item kind note): their description is the text read.
  spec.items.forEach((it, i) => {
    if (it.kind === "note" && TIC.test(it.desc)) add("text.filler_line", `items[${i}].desc`, `The note "${it.name}" trails off: "${it.desc}".`, "Write the note as full, plain sentences without ellipses.");
  });

  const story = spec.open?.story;
  story?.acts.forEach((a, i) => {
    const p = `open.story.acts[${i}]`;
    if (!a.title.trim()) add("text.filler_line", `${p}.title`, `Act ${i + 1} has no title.`, "Give the act a short title of two to four words.");
    if (a.intro && (TIC.test(a.intro) || isFiller(a.intro))) add("text.filler_line", `${p}.intro`, `The intro of act ${i + 1} ("${a.intro}") says nothing plain.`, "Write one plain sentence: what changed and what the player is after now.");
  });
  story?.endings.forEach((e, i) => {
    const p = `open.story.endings[${i}]`;
    if (!e.title.trim()) add("text.filler_line", `${p}.title`, `Ending ${e.id} has no title.`, "Give the ending a short title.");
    if (!e.text.trim() || isFiller(e.text) || TIC.test(e.text)) add("text.filler_line", `${p}.text`, `Ending ${e.id} does not say what happened ("${e.text}").`, "Say plainly what happened because of the player's choices and how things stand now.");
    else if (e.text.length > PLAIN_LIMITS.ending) add("text.wordy", `${p}.text`, `Ending ${e.id} is ${e.text.length} characters.`, `Keep an ending under ${PLAIN_LIMITS.ending} characters.`);
  });
}

const sentencesOf = (text: string): string[] => splitSentences(text);

/* ============================================================ stale names */

/** A named thing the player can read about: a region, landmark, boss, NPC, item, enemy or object. */
export interface NamedEntity {
  kind: "region" | "landmark" | "boss" | "npc" | "item" | "enemy" | "object" | "quest";
  id: string;
  name: string;
}

export function namedEntities(spec: Spec): NamedEntity[] {
  const out: NamedEntity[] = [];
  for (const r of spec.regions) {
    out.push({ kind: "region", id: r.id, name: r.name });
    for (const l of r.landmarks) out.push({ kind: "landmark", id: l.id, name: l.name });
  }
  for (const b of spec.bosses) out.push({ kind: "boss", id: b.id, name: b.name });
  for (const n of spec.npcs) out.push({ kind: "npc", id: n.id, name: n.name });
  for (const i of spec.items) out.push({ kind: "item", id: i.id, name: i.name });
  for (const e of spec.enemies) out.push({ kind: "enemy", id: e.id, name: e.name });
  for (const o of spec.objects) if (o.name) out.push({ kind: "object", id: o.id, name: o.name });
  // A cut quest's title in an item's or a sign's text ("Find all 4 to complete Find 4 Gear Teeth") is stale too (#96).
  for (const q of spec.quests) if (q.title) out.push({ kind: "quest", id: q.id, name: q.title });
  return out;
}

export function cutPlaceName(spec: Spec, text: string, max: number): string {
  const t = text.trim();
  if (/[.!?]["”’')]*$/.test(t)) return "";
  const places = spec.regions.flatMap((r) => [r.name, ...r.landmarks.map((l) => l.name)]).map((n) => n.replace(/^the\s+/i, "").trim());
  for (const name of places) {
    const words = name.split(/\s+/);
    for (let k = words.length - 1; k > 0; k--) {
      const head = words.slice(0, k).join(" ");
      if (t.length + name.length - head.length <= max) continue;
      if (places.includes(head)) continue;
      if (new RegExp(`\\b(?:at|in|on|to|by|near|into) (?:the )?${head.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i").test(t)) return name;
    }
  }
  return "";
}

const normName = (s: string) => s.toLowerCase().replace(/^the\s+/, "").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();

/**
 * Names of things the `before` spec had and `after` no longer has (by kind and
 * id), unless something in `after` still carries the same name or a name
 * containing it. Very short names are ignored: they match too much.
 */
export function goneNames(before: Spec, after: Spec): string[] {
  const now = namedEntities(after);
  const ids = new Set(now.map((e) => `${e.kind}:${e.id}`));
  const live = now.map((e) => normName(e.name));
  const out = new Set<string>();
  for (const e of namedEntities(before)) {
    const n = normName(e.name);
    if (ids.has(`${e.kind}:${e.id}`) || n.length < 4) continue;
    if (live.some((l) => l === n || l.includes(n))) continue;
    // A cut quest's title is a stale name only when it is a real name ("The Lantern Route"): an
    // instruction-shaped title ("Talk to Ode", "Find the Ledger Page") or one built around things that
    // still exist would make every sentence giving that instruction look stale.
    if (e.kind === "quest" && (startsWithVerb(e.name, true) || /^talk\b/i.test(e.name) || live.some((l) => l.length >= 4 && ` ${n} `.includes(` ${l} `)))) continue;
    out.add(e.name);
  }
  return [...out];
}

/** Whether a text names `name`, singular or plural, as a whole phrase (a leading "The" optional, case ignored; the plural of a one-word name only as written). */
export function namesPhrase(text: string, name: string): boolean {
  const n = normName(name);
  if (!n) return false;
  const said = ` ${normName(text)} `;
  if (said.includes(` ${n} `)) return true;
  const many = plural(name.trim());
  if (!said.includes(` ${normName(many)} `)) return false;
  return n.includes(" ") || new RegExp(`(?<![A-Za-z'’])${many.replace(/^the\s+/i, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z])`).test(text);
}

/** Player-facing strings read in play (not names, looks, design notes or character bibles). */
export function readableText(spec: Spec): TextString[] {
  const facts = spec.rules.flatMap((r, i) => (isFactRule(spec, r) ? [`rules[${i}].`] : []));
  return collectText(spec).filter((s) => s.text && !/\.(name|tags)$|^meta\.(title|tone)$|^brief\.|\.bible\.|\.role$/.test(s.path) && !facts.some((f) => s.path.startsWith(f)));
}

/**
 * Text that names something that no longer exists: after repair removed or
 * renamed regions, bosses, NPCs, items or landmarks, a line still sending the
 * player to them is worse than a vague one. `gone` comes from `goneNames`.
 */
export function staleNameIssues(spec: Spec, gone: readonly string[]): Issue[] {
  if (!gone.length) return [];
  const out: Issue[] = [];
  for (const s of readableText(spec)) {
    const hit = gone.filter((n) => namesPhrase(s.text, n));
    if (!hit.length) continue;
    out.push({
      code: "text.stale_name", severity: "error", path: s.path,
      message: `"${s.text.slice(0, 120)}" names ${hit.map((h) => `"${h}"`).join(", ")}, which the game no longer has.`,
      hint: "Rewrite the line with names from the current game, or drop the sentence.",
    });
  }
  return out;
}
