/**
 * compile(): authoring sections -> canonical GameSpec.
 *
 * Pure and deterministic. Anything a model gets slightly wrong is repaired
 * here in code: defaults are applied, tiers and ranges clamped, ids slugged
 * and de-duplicated, dangling references remapped to the nearest valid id or
 * dropped, vocabulary invalid for the view remapped, lock-and-key ordering
 * guaranteed, and the result validated with parseSpec. Every non-trivial
 * repair is logged in `repairs` so the report can say what code fixed.
 *
 * Input may be partial (a fill stage that failed is null) or slightly off
 * schema (instructed-JSON fallbacks): every field is read defensively.
 */
import { settleCollectedAgain } from "./open/again";
import { settleDistrictClears } from "./open/clears";
import { settleNights } from "./open/nights";
import {
  ABILITIES, BEATS, BOSS_MOVEMENT, BOSS_PATTERNS, ELEMENTS, EMOTES, ITEM_KINDS, LIGHTING, MUSIC_MOODS, SFX_KITS, TREATMENTS,
  UI_THEMES, UPGRADE_STATS, WEAPON_KINDS, WEATHER, ENEMY_ARCHETYPES, LAYOUTS, OBJECTIVES, available, parseSpec,
  type Behavior, type Boss, type BossAttack, type ChecklistItem, type Dialogue, type DialogueNode, type Enemy, type GameSpec,
  type Item, type Npc, type Quest, type Region, type Rule, type Upgrade, type View, type Weapon, type WorldObject, type Look,
} from "@gen/spec";
import { settleBoughtVehicles } from "./open/bought";
import { settleGivingAltars } from "./open/altars";
import { settleRunsDry } from "./open/rundry";
import { settleSealedTeleports } from "./open/sealed-teleport";
import { PALETTE_IDS } from "@gen/design";
import { playerHitDamage } from "@gen/verify/fairness";
import { RUNS_DEFAULT, SIM_DEFEND, SIM_VERSION, BOSS_HP, DIFFICULTY_SETTING, ENEMY_HP, UPGRADE_TIER_PCT, UPGRADE_TIER_STATS, difficultyHpMul, gameVehicleWords, t5 } from "@gen/spec";
import { decidedCamera, decidedDifficulty, specMinutes, type Axes } from "../authoring/axes";
import type { BriefOut, EncountersOut, NarrativeOut, SkeletonOut, TablesOut } from "../authoring/schemas";
import { CHECK_KINDS } from "../authoring/schemas";
import type { OpenSections } from "../authoring/open";
import { openContext, registerOpen, type OpenCtx } from "./open/context";
import { buildBlocks, buildFactions, buildPeds, buildRecipes, buildVehicles, openItemFields } from "./open/tables";
import { districtFor, ensureHome, openBlock, openLayout, placeFor } from "./open/world";
import { closeMissions, finaleOnlyWins, missionMeta, missionQuests, openOrphanGates, openStageText, settleChoices, settleMissionItems, settleRecipeInputs, settleStages, stageExtras } from "./open/missions";
import { breakStageCycles, carryShopHeals, closeSandbox, closeSurvival, tierPrice } from "./open/closure";
import { settleAmmo } from "./open/ammo";
import { dropRouteToGiver, settleHeldCollects, splitSiblingActivates } from "./open/sense";
import { settleMetStages } from "./open/met";
import { settleNewPlaces } from "./open/newplaces";
import { settleItemNames, settlePlaceNames } from "./open/names";
import { fixSeals, raiseSupply, sealFinale, sealPromised } from "./open/seals";
import { alignToolLadder } from "./open/tiers";
import { describePlannedTools, planToolOutputs } from "./open/outputs";
import { settleStageTools } from "./open/rungs";
import { buildBarks, buildStory, registerEndings } from "./open/story";
import { arr, bool, clamp, clip, hash, int, num, slug, str, tier, titleCase, uniq, uniqueSlug } from "../util/text";
import { defaultLook, defaultPhases, paletteFor } from "./defaults";
import { fitSurviveStages } from "./waves";
import { newTables, normActions, normConds, normGate, normObjective, normTrigger, resolveRef, type Ctx } from "./logic";
import { lightPylons, pruneDangling } from "./prune";
import { dropSpentAdvances } from "./spent";
import { settleUnspentCurrency } from "./currency";
import { settleGenVersion, settleOpenGenVersion } from "./gen";
import { joinChoiceFlags, settleBossChoice } from "./bosschoice";
import { attachOrphans, dropHollowChoices, sourceNeededItems } from "./orphans";
import { guardPylons } from "./guard";
import { oneBossPerArena } from "./bossarena";
import { settleNamedLand } from "./placebiome";
import { bossRushBeats, isBossRush, offerPowerAfterBosses } from "./bossrush";
import { settleSimVersion } from "./sim";
import { offerUpgradeAfterRooms } from "./rooms";
import { dropDoubleTakes } from "./handovers";
import { settleGifts } from "./gifts";
import { buildAccusation } from "./accusation";
import { adoptAccusation } from "./adopt";
import { questionBeforeAccusing } from "./questioning";
import { calmPeace, dropUnplaced } from "../stages/calm";
import { followStart, servedGiverRepeats } from "./repeats";
import { promisesPeace } from "@gen/verify/peace";
import { settleWaveRewards } from "./wave-rewards";
import { fillEmptyChests } from "./chests";
import { SOLITARY_CHECK } from "../stages/solitary";
import { gateStoryDoors } from "./storydoors";
import { countLine } from "./counts";
import { gateFinale } from "./finale";
import { buildClueShowing } from "./clues";
import { honestRescues } from "./rescue";
import { clipBanner, stripBannerNames } from "./banners";
import { placeFacts } from "./facts";
import { MAKE_STATION, settleMaking } from "./making";
import { ANIMAL_CHECK, MAKE_CHECK, READ_CHECK } from "@gen/verify";
import { placeReadings, readableKinds } from "./reading";
import { objectiveBySay } from "./open/stagewords";
import { settleAnimals } from "./open/animals";
import { decideChoices } from "./deciding";
import { endEveryOption } from "./fates";
import { settleChoiceAfterWin } from "./winchoice";
import { fittingOpenings, openingsLine } from "./openings";
import { settleEndingChoices, settleForcedEndings } from "./open/endings";
import { settleChoiceEffects } from "./open/choicefx";
import { elementUse } from "./elements";
import { animalGives, buildFlesh } from "./open/flesh/build";
import { settleFlesh } from "./open/flesh/settle";
import { resolveJobRefs } from "./open/flesh/jobref";
import { resolveTameRefs } from "./open/flesh/tameref";
import { settleRides } from "./open/rides";
import { settleBoatRides } from "./open/boats";
import { settleDistrictsBehind } from "./open/behind";
import { settleCollectibleHunts } from "./open/flesh/hunt";
import { settleCompanionTiming, settleFactionMembers } from "./open/flesh/cast";
import { settleDistrictWaves } from "./open/waves";
import { settleKeySources } from "./open/keysource";
import { settleSources } from "./open/sources";
import { regionOrder, solve } from "./solver";
import { SHOP_MAX_OPEN } from "./open/closure";
import { abilityFor, aimFor, archetypeFor, beatFor, biomeFor, elementFor, isIn, layoutFor, objectTypeFor, vocab, withOpenVocab } from "./view";

export interface Authoring {
  seed: number;
  axes: Axes;
  brief: Partial<BriefOut> | null;
  skeleton: Partial<SkeletonOut> | null;
  narrative?: Partial<NarrativeOut> | null;
  encounters?: Partial<EncountersOut> | null;
  tables?: Partial<TablesOut> | null;
  /**
   * Open-world sections (docs/OPENWORLD.md). Present (even with null parts) only
   * for open-world games; its presence is what makes compile() build `spec.open`.
   */
  open?: Partial<OpenSections> | null;
  /**
   * Gameplay elements are on (docs/ELEMENTS.md): a behaviours entry with empty states
   * whose id names a library element compiles to that element's proven states.
   */
  elements?: boolean;
  /**
   * The simulation version of the stored game this rebuilds (decompile writes it: 1 for a game stored without
   * meta.sim). Absent for a new game, which is compiled with SIM_VERSION (compile/sim.ts).
   */
  sim?: number;
  /**
   * #220: the run worlds of the stored game this rebuilds (decompile writes it: 0 for a game stored without
   * meta.runs), kept as stored. Absent for a new game, which gets them when it is built in runs (runWorlds).
   */
  runs?: number;
}

export interface CompileResult {
  spec: GameSpec;
  repairs: string[];
}

type Rec = Record<string, unknown>;
const o = (x: unknown): Rec => (x && typeof x === "object" && !Array.isArray(x) ? (x as Rec) : {});
const list = (x: unknown): Rec[] => arr(x).map(o);

const RANGED = new Set(["ranged_shot", "ranged_charge", "thrown_bomb", "boomerang", "auto_shot"]);
const COMBAT_BEATS = new Set(["gauntlet", "combat_room", "ambush", "waves", "miniboss"]);
const MAX_BEATS = 16;

/**
 * Open worlds' table caps (docs/FLESHOUT.md, P1): a story in three acts has nine or ten
 * story missions, a finale and four to six side missions and activities, a cast of eight
 * to twelve named characters, and conversations that follow the story through more
 * conditional openings. Regional games keep their caps, except `starts`, which holds for every game.
 */
/**
 * Stages a model may write for one quest: more are cut here, as before. `QUEST_STAGES_MAX` in @gen/spec is
 * higher only for stages compile adds itself (compile/questioning.ts); the authoring schemas set no count.
 */
export const AUTHORED_STAGES_MAX = 8;

export const OPEN_CAPS = { quests: 24, dialogues: 28, npcs: 16, items: 40, objects: 40, starts: 40 } as const;

export function compile(a: Authoring): CompileResult {
  const oc = openContext(a.open, a.axes);
  // Open worlds may use open-world vocabulary the sim has not enabled yet (see view.ts).
  return withOpenVocab(!!oc, () => compileWith(a, oc));
}

function compileWith(a: Authoring, oc: OpenCtx | null): CompileResult {
  const view: View = oc || a.axes.view === "top" ? "top" : "side";
  const ctx: Ctx = { view, t: newTables(), repairs: [], flagsSet: new Set() };
  const { t } = ctx;
  const fix = (msg: string) => ctx.repairs.push(msg);
  const brief = o(a.brief);
  const sk = o(a.skeleton);
  const narr = o(a.narrative);
  const enc = o(a.encounters);
  const tab = o(a.tables);
  const combatOn = a.axes.combat !== "none";

  /* --------------------------------------------------- 1. register all ids */

  let rawRegions = list(sk.regions).slice(0, 8);
  if (!rawRegions.length) {
    rawRegions = list(brief.regions).slice(0, 8).map((r, i) => ({
      ...r, id: r.name, beats: [], difficulty: r.difficulty || 2 + i * 2,
      landmarks: arr(r.landmarks).map((l) => ({ id: str(l), name: str(l), tags: str(l) })),
      // Linear chain in play order; lock-and-key repairs come later.
      connections: i + 1 < arr(brief.regions).length ? [{ to: list(brief.regions)[i + 1]!.name }] : [],
    }));
    if (!rawRegions.length) rawRegions = [{ id: "start", name: "The First Steps", biome: "meadow" }];
    fix("skeleton had no regions; regions were derived from the brief");
  }
  const regionIds = rawRegions.map((r, i) => t.region.add(r.id, r.name, `region_${i + 1}`));
  const landmarksOf = new Map<string, string[]>();
  const rawLandmarks = new Map<string, Rec[]>();
  rawRegions.forEach((r, i) => {
    const ls = list(r.landmarks).slice(0, 8);
    rawLandmarks.set(regionIds[i]!, ls);
    landmarksOf.set(regionIds[i]!, ls.map((l, j) => t.landmark.add(l.id, l.name, `${regionIds[i]}_landmark_${j + 1}`)));
  });
  const rawWeapons = orBrief(list(sk.weapons), list(brief.weapons), (w) => ({ id: w.name, name: w.name, kind: w.kind, lookTags: w.name, damage: 3, speed: 3, range: 3 })).slice(0, 8);
  const weaponIds = rawWeapons.map((w, i) => t.weapon.add(w.id, w.name, `weapon_${i + 1}`));
  const rawEnemies = orBrief(list(sk.enemies), list(brief.enemies), (e, i) => ({ id: e.name, name: e.name, archetype: e.archetype, lookTags: e.concept || e.name, toughness: 1 + Math.min(3, i), speed: 3, power: 2 })).slice(0, 16);
  const enemyIds = rawEnemies.map((e, i) => t.enemy.add(e.id, e.name, `enemy_${i + 1}`));
  const rawBosses = orBrief(list(sk.bosses), list(brief.bosses), (b) => ({ id: b.name, name: b.name, title: b.title, lookTags: b.concept || b.name, toughness: 3 })).slice(0, 8);
  const bossIds = rawBosses.map((b, i) => t.boss.add(b.id, b.name, `boss_${i + 1}`));
  const rawNpcs = orBrief(list(sk.npcs), list(brief.cast), (c) => ({ id: c.name, name: c.name, role: c.role, lookTags: c.name, personality: c.concept, region: c.region })).slice(0, oc ? OPEN_CAPS.npcs : 12);
  const npcIds = rawNpcs.map((n, i) => t.npc.add(n.id, n.name, `npc_${i + 1}`));
  const rawItems = orBrief(list(sk.items), list(brief.items), (x) => ({ id: x.name, name: x.name, kind: x.kind, lookTags: x.name, ref: x.kind === "ability" ? x.purpose : "" })).slice(0, oc ? OPEN_CAPS.items : 30);
  // Open worlds: vehicle, faction, block and recipe ids, and the items their sections imply.
  if (oc) registerOpen(oc, ctx, rawItems);
  // A recipe written for a tool makes that tool, minted here when the game lacks it (issue #279).
  if (oc) for (const m of planToolOutputs(oc, ctx, rawItems)) fix(m);
  const itemIds = rawItems.map((x, i) => t.item.add(x.id, x.name, `item_${i + 1}`));
  // Open worlds: what each block is, for objectives that name a block instead of its drop.
  if (oc) {
    ctx.blocks = new Map(oc.raw.blocks.map((b, i) => [t.block.ids[i]!, {
      kind: str(b.kind), drop: t.item.resolve(b.drop), region: t.region.resolve(Array.isArray(b.regions) ? b.regions[0] : ""),
    }]));
  }
  const rawUpgrades = list(sk.upgrades).slice(0, 16);
  const upgradeIds = rawUpgrades.map((u, i) => t.upgrade.add(u.id, u.name, `upgrade_${i + 1}`));
  const rawObjects = list(sk.objects).slice(0, oc ? OPEN_CAPS.objects : 30);
  const objectIds = rawObjects.map((x, i) => t.object.add(x.id, x.name, `object_${i + 1}`));
  // Open worlds: missions replace the logic part's quests.
  const missionRaw = oc ? missionQuests(oc) : [];
  const rawQuests = (missionRaw.length ? missionRaw : list(sk.quests)).slice(0, oc ? OPEN_CAPS.quests : 10);
  const questIds = rawQuests.map((q, i) => t.quest.add(q.id, q.title, `quest_${i + 1}`));
  const rawDialogues = list(narr.dialogues).slice(0, oc ? OPEN_CAPS.dialogues : 16);
  // Story endings (open worlds with a story bible): registered now so set_ending actions can name them.
  if (oc) registerEndings(oc, ctx);
  const dialogueIds = rawDialogues.map((d, i) => t.dialogue.add(d.id, d.npc ? `${str(d.npc)} talk` : "", `dialogue_${i + 1}`));
  const rawBehaviors = list(enc.behaviors).slice(0, 4);
  const behaviorIds = rawBehaviors.map((b, i) => t.behavior.add(b.id, "", `behavior_${i + 1}`));

  const start = t.region.resolve(sk.start) || regionIds[0]!;

  /* --------------------------------------------------------------- 2. items */

  const items: Item[] = rawItems.map((x, i) => {
    const id = itemIds[i]!;
    let kind = vocab(ITEM_KINDS, x.kind, "collectible");
    let ref = "";
    const openFields = oc ? openItemFields(kind, x, ctx) : null;
    if (openFields) {
      return { id, name: clip(x.name || titleCase(id), 40), kind: openFields.kind, ref: openFields.ref, n: openFields.n, look: { tags: clip(x.lookTags || x.name || id, 160) }, desc: "" };
    }
    if (kind === "ability") {
      ref = resolveRef("ability", x.ref, ctx) || resolveRef("ability", x.name, ctx);
      if (!ref) (kind = "collectible"), fix(`item ${id}: ability "${str(x.ref)}" not usable in ${view} view; made collectible`);
    } else if (kind === "weapon") {
      ref = t.weapon.resolve(x.ref) || t.weapon.resolve(x.name);
      if (!ref) (kind = "collectible"), fix(`item ${id}: weapon ref "${str(x.ref)}" missing; made collectible`);
    } else if (kind === "upgrade") {
      ref = t.upgrade.resolve(x.ref) || t.upgrade.resolve(x.name);
      if (!ref) (kind = "collectible"), fix(`item ${id}: upgrade ref "${str(x.ref)}" missing; made collectible`);
    }
    let n = num(x.n, 0);
    if (kind === "heal" || kind === "consumable") n = clamp(n > 0 ? (n <= 1 ? n * 100 : n) : kind === "heal" ? 25 : 50, 5, 100);
    else if (kind === "currency") n = clamp(n || 1, 1, 100);
    else n = 0;
    return {
      id, name: clip(x.name || titleCase(id), 40), kind, ref, n,
      look: { tags: clip(x.lookTags || x.name || id, 160) },
      desc: "",
    };
  });
  const reads = oc ? "" : str(list(brief.checklist).find((c) => c.check === READ_CHECK)?.ref);
  if (reads) readableKinds(items, reads, fix);
  const itemById = new Map(items.map((i) => [i.id, i]));
  const addItem = (base: string, name: string, kind: Item["kind"], ref: string, tags: string): string => {
    const id = t.item.add(base, name);
    const it: Item = { id, name: clip(name, 40), kind, ref, n: 0, look: { tags: clip(tags, 160) }, desc: "" };
    items.push(it);
    itemById.set(id, it);
    return id;
  };

  /* --------------------------------------------------------------- weapons */

  const weapons: Weapon[] = rawWeapons.map((w, i) => {
    const kind = vocab(WEAPON_KINDS, w.kind, "melee_swing");
    const melee = kind.startsWith("melee");
    const count = melee ? int(w.count, 1, 1, 3) : int(w.count, 1, 1, 7);
    return {
      id: weaponIds[i]!, name: clip(w.name || titleCase(weaponIds[i]!), 40), kind,
      look: { tags: clip(w.lookTags || w.name || kind, 160) },
      damage: tier(w.damage), speed: tier(w.speed), range: tier(w.range), knockback: tier(w.knockback, 2),
      element: elementFor(w.element), count,
      spread: RANGED.has(kind) && count > 1 ? clamp(num(w.spread, 30) || 30, 0, 360) : clamp(num(w.spread, 0), 0, 360),
      pierce: int(w.pierce, 0, 0, 5), bounce: int(w.bounce, 0, 0, 3), homing: bool(w.homing), arc: bool(w.arc),
    };
  });

  /* ----------------------------------------------------------------- player */

  const rp = o(sk.player);
  const bp = o(brief.player);
  const startAbilities = uniq(arr(rp.abilities).map((x) => abilityFor(view, x)).filter(Boolean)) as GameSpec["player"]["abilities"];
  let primary = t.weapon.resolve(rp.primary);
  if (!primary && combatOn) {
    if (!weapons.length) {
      // The combat answer's implied weapons (design onboarding) pick the default kind.
      const kind = vocab(WEAPON_KINDS, (a.axes.implies?.weapons ?? []).find((w) => w !== "none"), "melee_swing");
      const id = t.weapon.add("trusty_weapon", "Trusty Weapon");
      weapons.push({ id, name: kind === "melee_swing" ? "Trusty Blade" : "Trusty Shot", kind, look: { tags: kind === "melee_swing" ? "short sword" : "glowing bolt" }, damage: 3, speed: 3, range: 3, knockback: 2, element: "none", count: kind === "melee_swing" ? 2 : 1, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false });
      fix("no weapons authored for a combat game; added a default weapon");
    }
    primary = weapons[0]!.id;
  }
  // A peaceful game states it with a weapon of kind none (the engine's "no attack"), which checklists can test for.
  if (!primary && !combatOn && !weapons.some((w) => w.kind !== "none")) {
    const existing = weapons.find((w) => w.kind === "none");
    const id = existing?.id ?? t.weapon.add("no_attack", "No Attack");
    if (!existing) weapons.push({ id, name: "No Attack", kind: "none", damage: 1, speed: 3, range: 1, knockback: 1, element: "none", count: 1, spread: 0, pierce: 0, bounce: 0, homing: false, arc: false });
    primary = id;
  }
  const secondary = t.weapon.resolve(rp.secondary);
  const special = t.weapon.resolve(rp.special);
  const player: GameSpec["player"] = {
    name: clip(rp.name || bp.name || "Hero", 40),
    look: { tags: clip(rp.lookTags || bp.lookTags || "small brave adventurer", 160) },
    hp: tier(rp.hp), speed: tier(rp.speed), jump: view === "side" ? tier(rp.jump) : 3,
    aim: aimFor(view, rp.aim) as GameSpec["player"]["aim"],
    abilities: startAbilities,
    primary, secondary: secondary !== primary ? secondary : "", special: special !== primary && special !== secondary ? special : "",
    items: list(rp.startItems).map((s) => ({ item: t.item.resolve(s.item), n: int(s.n, 1, 1, 99) })).filter((s) => s.item).slice(0, 6),
  };

  /* --------------------------------------------------------------- upgrades */

  const upgrades: Upgrade[] = rawUpgrades.map((u, i) => {
    const stat = vocab(UPGRADE_STATS, u.stat, "damage");
    const flat = stat === "projectile_count" || stat === "pierce";
    return {
      id: upgradeIds[i]!, name: clip(u.name || titleCase(stat), 40), desc: clip(u.desc || `Improves ${stat.replace(/_/g, " ")}.`, 120), stat,
      amount: flat ? clamp(Math.round(num(u.amount, 1)) || 1, 1, 3) : upgradePercent(stat, clamp(num(u.amount, 15) || 15, 1, 100)),
      maxStacks: int(u.maxStacks, 5, 1, 10),
    };
  });

  /* ---------------------------------------------------------------- enemies */

  const enemies: Enemy[] = rawEnemies.map((e, i) => ({
    id: enemyIds[i]!, name: clip(e.name || titleCase(enemyIds[i]!), 40), archetype: archetypeFor(view, e.archetype),
    look: { tags: clip(e.lookTags || e.name || "creature", 160) },
    toughness: tier(e.toughness, 2), speed: tier(e.speed), power: tier(e.power, 2), aggression: tier(e.aggression),
    element: elementFor(e.element), flying: bool(e.flying),
    minion: t.enemy.resolve(e.minion),
    drops: list(e.drops).map((d) => ({ item: t.item.resolve(d.item), chance: clamp(num(d.chance, 0.3) > 1 ? num(d.chance, 30) / 100 : num(d.chance, 0.3), 0, 1) })).filter((d) => d.item && d.chance > 0).slice(0, 3),
    behavior: "",
  }));
  if (enemies.length) {
    const weakest = [...enemies].sort((x, y) => x.toughness - y.toughness)[0]!;
    for (const e of enemies) {
      if (e.archetype === "flyer" || e.archetype === "swarm") e.flying = e.archetype === "flyer" ? true : e.flying;
      if (e.archetype === "spawner" || e.archetype === "splitter") {
        if (!e.minion || e.minion === e.id) {
          const other = enemies.find((x) => x.id !== e.id && (x.archetype === "swarm" || x.toughness <= 2)) ?? enemies.find((x) => x.id !== e.id);
          if (other) e.minion = other.id;
          else (e.archetype = "chaser"), (e.minion = "");
          fix(`enemy ${e.id}: ${e.archetype} needed a minion; set to "${e.minion || "none"}"`);
        }
      } else e.minion = e.minion === e.id ? "" : e.minion;
    }
    void weakest;
  }
  const weakestEnemy = () => [...enemies].filter((e) => e.archetype !== "spawner").sort((x, y) => x.toughness - y.toughness)[0]?.id ?? "";

  /* ----------------------------------------------------------------- bosses */

  const encBosses = list(enc.bosses);
  const briefBosses = list(brief.bosses);
  const bosses: Boss[] = rawBosses.map((b, i) => {
    const id = bossIds[i]!;
    const e = encBosses.find((x) => t.boss.resolve(x.boss) === id) ?? {};
    const toughness = tier(b.toughness, 3);
    let phases = normPhases(list(e.phases), ctx, enemies.length ? weakestEnemy() : "");
    if (!phases.length) {
      phases = defaultPhases(id, toughness, weakestEnemy());
      fix(`boss ${id}: no phase design arrived; used default telegraphed phases`);
    }
    const bb = briefBosses.find((x) => slug(x.name) === slug(b.name)) ?? {};
    return {
      id, name: clip(b.name || titleCase(id), 40), title: clip(b.title || bb.title || "", 60),
      look: { tags: clip(b.lookTags || b.name || "towering monster", 160), scale: clamp(num(b.scale, 1.2) || 1.2, 0.8, 2.5) },
      toughness, movement: vocab(BOSS_MOVEMENT, b.movement, "stalk"), flying: bool(b.flying), phases,
      intro: clip(e.intro, 160), defeat: clip(e.defeat, 160),
      drops: list(e.drops).map((d) => ({ item: t.item.resolve(d.item), chance: clamp(num(d.chance, 1) > 1 ? num(d.chance, 100) / 100 : num(d.chance, 1), 0, 1) })).filter((d) => d.item).slice(0, 3),
    };
  });

  /* -------------------------------------------------------------- behaviors */

  const behaviors: Behavior[] = [];
  rawBehaviors.forEach((b, i) => {
    const id = behaviorIds[i]!;
    const enemy = t.enemy.resolve(b.enemy);
    if (a.elements && !list(b.states).length) {
      // A library element by id: its proven states, on the named enemy.
      const host = enemies.find((x) => x.id === enemy);
      const use = elementUse(b.id, host, enemies, view);
      if ("drop" in use) return fix(`behaviour ${id}: ${use.drop}; dropped`);
      behaviors.push({ id, states: use.states });
      host!.behavior = id;
      if (id !== use.element) fix(`behaviour ${id}: library behaviour ${use.element} used again on ${host!.id}`);
      return;
    }
    const rawStates = list(b.states).slice(0, 8);
    const stateIds: string[] = [];
    for (const s of rawStates) {
      stateIds.push(uniqueSlug(slug(s.id, `state_${stateIds.length + 1}`), new Set(stateIds)));
    }
    const resolveState = (x: unknown) => {
      const s = slug(x, "");
      return stateIds.includes(s) ? s : "";
    };
    type Step = Behavior["states"][number]["enter"][number];
    // Step refs by kind: spawn_minion -> enemy (empty = host's minion), give_item -> item (required), flags -> slug.
    const step = (x: Rec): Step | null => {
      const kind = x.do as Step["do"];
      let ref = "";
      if (kind === "spawn_minion") ref = t.enemy.resolve(x.ref);
      else if (kind === "give_item") {
        ref = t.item.resolve(x.ref);
        if (!ref) return null;
      } else if (kind === "set_flag" || kind === "clear_flag") {
        ref = slug(x.ref, "");
        if (!ref) return null;
        if (kind === "set_flag") ctx.flagsSet.add(ref);
      }
      return { do: kind, n: num(x.n, 0), ref, text: clip(x.text, 120) };
    };
    const steps = (xs: unknown) => list(xs).filter((x) => typeof x.do === "string").map(step).filter((x): x is Step => !!x).slice(0, 6);
    type Tr = Behavior["states"][number]["transitions"][number];
    const states = rawStates.map((s, j) => ({
      id: stateIds[j]!,
      enter: steps(s.enter),
      tick: steps(s.tick),
      every: clamp(num(s.every, 1) || 1, 0.1, 30),
      transitions: list(s.transitions)
        .map((tr): Tr => ({ to: resolveState(tr.to), when: tr.when as Tr["when"], n: num(tr.n, 0), ref: tr.when === "flag_set" || tr.when === "flag_clear" ? slug(tr.ref, "") : str(tr.ref) }))
        .filter((tr) => tr.to && typeof tr.when === "string" && (!(tr.when === "flag_set" || tr.when === "flag_clear") || tr.ref))
        .slice(0, 6),
    }));
    if (!enemy || !states.length) return;
    behaviors.push({ id, states });
    const en = enemies.find((x) => x.id === enemy);
    if (en) en.behavior = id;
  });

  /* ---------------------------------------------------------------- regions */

  const encRegions = list(enc.regions);
  const tabRegions = list(tab.regions);
  const n = rawRegions.length;
  const wantsBacktracking = a.axes.structure === "connected" || a.axes.genre === "metroidvania_lite" || a.axes.progression === "abilities" && a.axes.genre !== "action_platformer" && a.axes.genre !== "precision_platformer";
  const regions: Region[] = rawRegions.map((r, i) => {
    const id = regionIds[i]!;
    // A region named for a kind of land is drawn as that land (round C #234); regional games only.
    const land = oc ? null : settleNamedLand(str(r.name), biomeFor(r.biome), vocab(WEATHER, r.weather, "none"));
    const biome = land?.biome ?? biomeFor(r.biome);
    if (land?.changed) fix(`region ${regionIds[i]}: named for ${land.biome} land but written as ${biomeFor(r.biome)}; drawn as ${land.biome}`);
    let layout = layoutFor(view, r.layout, view === "side" ? (i === n - 1 && n > 1 ? "side_arena" : "side_linear") : "top_overworld") as Region["layout"];
    // Open worlds: every outdoor region is a district of the one map; the start region always is.
    if (oc) layout = openLayout(layout, id === start) as Region["layout"];
    // Interconnected hubs are the costliest layout to generate and to navigate: only where the design wants backtracking.
    if (layout === "side_hub" && !wantsBacktracking) {
      layout = "side_linear";
      fix(`region ${regionIds[i]}: side_hub without a need for backtracking became side_linear`);
    }
    const lighting = vocab(LIGHTING, r.lighting, "day");
    const er = encRegions.find((x) => t.region.resolve(x.region) === id) ?? {};
    const tr = tabRegions.find((x) => t.region.resolve(x.region) === id) ?? {};
    const palette = !land?.changed && PALETTE_IDS.includes(str(tr.palette)) ? str(tr.palette) : paletteFor(biome, lighting);
    const mix = list(er.enemies)
      .map((m) => ({ enemy: t.enemy.resolve(m.enemy), weight: clamp(num(m.weight, 1) || 1, 0.1, 10), ...(oc && ["day", "night"].includes(str(m.when)) ? { when: m.when as "day" | "night" } : {}) }))
      .filter((m) => m.enemy);
    const landmarkIds = landmarksOf.get(id)!;
    const landmarks: Region["landmarks"] = rawLandmarks.get(id)!.map((l, j) => ({ id: landmarkIds[j]!, name: clip(l.name || titleCase(landmarkIds[j]!), 40), tags: clip(l.tags || l.name || "landmark", 120) }));
    // Open worlds: district landmarks are points of interest.
    if (oc && layout === "top_open") for (const l of landmarks) {
      const pl = placeFor(oc, ctx, l);
      if (pl.poi) l.poi = pl.poi;
      if (pl.interior) l.interior = true;
    }
    return {
      id, name: clip(r.name || titleCase(id), 40), biome, layout, size: (["S", "M", "L"].includes(str(r.size)) ? r.size : "M") as Region["size"],
      difficulty: int(r.difficulty, Math.round(1 + (8 * i) / Math.max(1, n - 1)), 1, 10), palette, lighting,
      weather: land?.changed ? vocab(WEATHER, land.weather, "none") : vocab(WEATHER, r.weather, "none"),
      beats: [],
      enemies: dedupeBy(mix, (m) => m.enemy).slice(0, 6),
      boss: t.boss.resolve(r.boss),
      landmarks,
      connections: [],
      ...(int(er.waveCount, 0, 0, 30) > 0 ? { waves: { count: int(er.waveCount, 5, 1, 30), seconds: int(er.waveSeconds, 30, 5, 120) } } : {}),
      intro: regionBanner(clip(r.name || titleCase(id), 40), str(r.intro)),
      ...(oc && layout === "top_open" ? { district: districtFor(oc, ctx, { id, name: str(r.name), biome, difficulty: int(r.difficulty, 3, 1, 10) }, id === start) } : {}),
    };
  });
  const regionById = new Map(regions.map((r) => [r.id, r]));

  // Beats need every table, so they are built after regions exist.
  rawRegions.forEach((r, i) => {
    const region = regions[i]!;
    region.beats = normBeats(list(r.beats), region, ctx, landmarksOf.get(region.id)!);
  });
  // A boss rush is its bosses: no waves, gauntlets or obstacle courses on the way to one (round C #228).
  const rush = !oc && isBossRush(a.axes);
  if (rush) bossRushBeats(regions, fix);

  // Connections: resolved, de-duplicated, no self loops.
  rawRegions.forEach((r, i) => {
    const region = regions[i]!;
    const conns: Region["connections"] = [];
    for (const c of list(r.connections)) {
      const to = t.region.resolve(c.to);
      if (!to || to === region.id || conns.some((x) => x.to === to)) continue;
      const gate = normGate(c.gate, ctx);
      conns.push(gate ? { to, gate } : { to });
    }
    region.connections = conns.slice(0, 6);
  });
  // Every region reachable from start (ignoring gates): link orphans from the previous region in list order.
  for (let guard = 0; guard < regions.length; guard++) {
    const order = regionOrder({ regions, start });
    const orphan = regions.find((r) => !order.includes(r.id));
    if (!orphan) break;
    const idx = regions.indexOf(orphan);
    const prev = [...regions.slice(0, idx)].reverse().find((r) => order.includes(r.id)) ?? regionById.get(start)!;
    prev.connections.push({ to: orphan.id });
    fix(`region ${orphan.id} was unreachable; connected it from ${prev.id}`);
  }
  // Way back: top-down worlds and side hubs get return paths so backtracking is possible.
  for (const r of regions) {
    for (const c of r.connections) {
      const dest = regionById.get(c.to)!;
      const wantsBack = view === "top" || r.layout === "side_hub" || dest.layout === "side_hub";
      if (wantsBack && !dest.connections.some((x) => x.to === r.id) && dest.connections.length < 6) dest.connections.push({ to: r.id });
    }
  }

  /* ------------------------------------------------------------------- npcs */

  const castOf = (name: string) => list(brief.cast).find((c) => slug(c.name) === slug(name));
  const npcs: Npc[] = rawNpcs.map((x, i) => {
    const id = npcIds[i]!;
    const region = t.region.resolve(x.region) || t.region.resolve(castOf(str(x.name))?.region) || start;
    return {
      id, name: clip(x.name || titleCase(id), 40), role: clip(x.role || "villager", 60),
      look: { tags: clip(x.lookTags || x.name || "friendly villager", 160) },
      bible: { personality: clip(x.personality || "Kind and a little guarded.", 200), voice: clip(x.voice || "Plain, warm, short sentences.", 200), wants: clip(x.wants || "To see the journey succeed.", 200) },
      dialogue: "",
      // Open worlds write shop prices as tiers (ECONOMY.price).
      shop: list(x.shop).map((s) => ({ item: t.item.resolve(s.item), price: oc ? tierPrice(s.price) : int(s.price, 10, 0, 9999) })).filter((s) => s.item).slice(0, oc ? SHOP_MAX_OPEN : 6),
      region,
      at: t.landmark.resolve(x.at, landmarksOf.get(region)),
    };
  });

  /* ---------------------------------------------------------------- objects */

  const objects: WorldObject[] = [];
  rawObjects.forEach((x, i) => {
    const type = objectTypeFor(view, x.type);
    if (!type) return fix(`object ${objectIds[i]}: type "${str(x.type)}" not usable in ${view} view; dropped`);
    const region = t.region.resolve(x.region) || start;
    const gate = normGate(x.gate, ctx);
    const flag = x.flag ? slug(x.flag) : "";
    if (flag && ["switch", "pressure_plate", "torch", "altar"].includes(type)) ctx.flagsSet.add(flag);
    let text = clip(x.text, 240);
    if (type === "portal") text = t.region.resolve(x.text) || regions.find((r) => r.id !== region)?.id || "";
    objects.push({
      id: objectIds[i]!, type: type as WorldObject["type"], name: clip(x.name, 40),
      ...(x.lookTags ? { look: { tags: clip(x.lookTags, 160) } } : {}),
      region, at: t.landmark.resolve(x.at, landmarksOf.get(region)),
      ...(gate ? { gate } : {}),
      item: t.item.resolve(x.item), flag, text, hidden: bool(x.hidden),
    });
  });

  // key_door beats name a door of their own region (or none: the generator places a generic one).
  for (const r of regions) {
    for (const b of r.beats) {
      if (b.beat !== "key_door") continue;
      const named = objects.find((x) => x.id === b.ref);
      if (named?.type === "door" && named.region === r.id) continue;
      b.ref = objects.find((x) => x.type === "door" && x.region === r.id && x.gate)?.id ?? objects.find((x) => x.type === "door" && x.region === r.id)?.id ?? "";
    }
  }

  /* ---------------------------------------------------------------- quests */

  const winText = clip(tab.winText || "", 240);
  // With waves, survive stages count waves (fitted to the regions' wave counts after the waves fix-ups below).
  ctx.waves = !oc && regions.some((r) => r.waves || r.beats.some((b) => b.beat === "waves"));
  const quests: Quest[] = [];
  rawQuests.forEach((q, i) => {
    const stages = list(q.stages)
      .map((s) => {
        const objective = normObjective(oc && q.mission ? objectiveBySay(s, ctx, objects, regions, q, fix) : s.objective, ctx);
        if (!objective) return null;
        const stage = { text: clip(s.text || defaultStageText(objective, ctx), 80), objective, then: normActions(s.then, ctx, 6, { winText }) };
        return oc && q.mission ? { ...stage, ...stageExtras(s, objective, ctx, winText) } : stage;
      })
      .filter((s): s is NonNullable<typeof s> => !!s)
      .filter(((n) => (s) => s.objective.to === MAKE_STATION || n++ < AUTHORED_STAGES_MAX)(0));
    if (!stages.length) return fix(`quest ${questIds[i]}: no stage had a valid objective; dropped`);
    quests.push({
      id: questIds[i]!, title: clip(q.title || titleCase(questIds[i]!), 50), desc: clip(q.desc, 200), main: bool(q.main), auto: bool(q.auto),
      stages, rewards: normActions(q.rewards, ctx, 6, { winText }), next: t.quest.resolve(q.next),
      ...(oc && q.mission ? { mission: missionMeta(q, ctx) } : {}),
    });
  });
  for (const q of quests) if (q.next === q.id || !quests.some((x) => x.id === q.next)) q.next = "";

  /* -------------------------------------------------------------- dialogues */

  const dialogues: Dialogue[] = [];
  /** Who each conversation was written for, as authored ("bea_and_kit" for a pair). */
  const writtenFor = new Map<string, string>();
  rawDialogues.forEach((d, i) => {
    const dlg = normDialogue(d, dialogueIds[i]!, ctx, winText, quests, npcs);
    if (!dlg) return fix(`dialogue ${dialogueIds[i]}: no usable nodes; dropped`);
    const owner = t.npc.resolve(d.npc) || t.npc.resolve(dlg.nodes.find((x) => t.npc.has(x.who))?.who);
    dialogues.push(dlg);
    // Empty when written for nobody: slug's fallback ("x") would read as a name nobody has.
    const forName = str(d.npc).trim() || owner;
    writtenFor.set(dlg.id, forName ? slug(forName) : "");
    const npc = npcs.find((x) => x.id === owner && !x.dialogue);
    if (npc) npc.dialogue = dlg.id;
  });
  // A conversation written for a pair ("bea_and_kit") belongs to both people: the one the pair's id resolved to
  // has it, and the other runs it too, instead of a one-line greeting that sets none of its flags.
  for (const npc of npcs) {
    if (npc.dialogue) continue;
    const pair = dialogues.find((dl) => (writtenFor.get(dl.id) ?? "").split("_and_").includes(npc.id) && (writtenFor.get(dl.id) ?? "").includes("_and_"));
    if (!pair) continue;
    npc.dialogue = pair.id;
    fix(`npc ${npc.id}: runs the conversation written for ${writtenFor.get(pair.id)}`);
  }
  // A conversation written for a name nobody has, beside exactly one person who has no conversation: the same
  // person under two names (an edit's people part called the new shopkeeper "Barnaby", its dialogue part
  // "dune_clawsmith"; GitHub #289). The person runs it and speaks its lines, instead of a one-line greeting beside
  // a conversation nobody can open.
  {
    const silent = npcs.filter((x) => !x.dialogue);
    const claimed = new Set(npcs.map((x) => x.dialogue).filter(Boolean));
    // A conversation something starts (a rule, a quest step, another conversation) is a scene with its own way in,
    // not a person's lost talk: handing it over would put a narrator's words in a bystander's mouth.
    const opened = new Set<string>();
    const scan = (v: unknown, raw: boolean): void => {
      if (Array.isArray(v)) return v.forEach((x) => scan(x, raw));
      if (!v || typeof v !== "object") return;
      const a = v as Record<string, unknown>;
      if (a.do === "start_dialogue" && a.ref) opened.add(raw ? resolveRef("dialogue", a.ref, ctx) : String(a.ref));
      for (const x of Object.values(a)) scan(x, raw);
    };
    scan([quests, dialogues], false);
    scan(list(sk.rules), true);
    // Whom it was written for: its authored `npc` field only. A stored game's unowned conversation decompiles with
    // an empty one, so an edit never hands it to a character it adds.
    const forWhom = (dl: Dialogue) => writtenFor.get(dl.id) ?? "";
    const nobody = (w: string) => !!w && w !== "narrator" && w !== "player" && !t.npc.has(w);
    const ownerless = dialogues.filter((dl) => !claimed.has(dl.id) && !opened.has(dl.id) && nobody(forWhom(dl)));
    if (silent.length === 1 && ownerless.length === 1) {
      const [npc, dl] = [silent[0]!, ownerless[0]!];
      npc.dialogue = dl.id;
      for (const n of dl.nodes) if (n.who === "narrator") n.who = npc.id;
      fix(`npc ${npc.id}: runs the conversation written for ${forWhom(dl)}, a name nobody has`);
    }
  }
  for (const npc of npcs) {
    if (npc.dialogue) continue;
    const id = t.dialogue.add(`${npc.id}_talk`);
    // A shopkeeper nobody wrote a line for says what they sell: an instruction the player can use. What a person
    // "wants" is a note about them in the third person ("To give Sir Pinch a stronger claw before the trip"), and
    // read as their greeting it told the player nothing (GitHub #289). Everyone else keeps the line as it was.
    const goods = npc.shop.map((g) => items.find((x) => x.id === g.item)?.name).filter((x): x is string => !!x);
    const said = goods.length ? `I sell ${goods.length > 1 ? `${goods.slice(0, -1).join(", ")} and ${goods[goods.length - 1]}` : goods[0]}.` : `${npc.bible.wants}`;
    dialogues.push({ id, starts: [{ node: "hello", if: [] }], nodes: [{ id: "hello", who: npc.id, text: clip(said, 280) || "Safe travels.", emote: "neutral", next: "end", choices: [], do: [] }] });
    npc.dialogue = id;
    fix(`npc ${npc.id}: no dialogue arrived; added a one-line greeting`);
  }

  /* ------------------------------------------------------------------ rules */

  ctx.makes = list(brief.checklist).some((c) => c.check === MAKE_CHECK);
  const rules: Rule[] = [];
  const ruleIds = new Set<string>();
  const teaches = list(brief.checklist).some((c) => c.check === "fact_per_region");
  for (const r of list(sk.rules).slice(0, 24)) {
    const trig = normTrigger(r.on, r.ref, r.n, ctx);
    if (!trig) continue;
    const doActs = normActions(r.do, ctx, 6, { winText });
    if (!doActs.length) continue;
    const id = uniqueSlug(slug(teaches || reads ? str(r.id).replace(teaches && reads ? /^(?:fact|read)_/i : teaches ? /^fact_/i : /^read_/i, "rule_") : r.id, `rule_${rules.length + 1}`), ruleIds);
    const conds = normConds(r.if, ctx);
    // A rule that sets flag F while requiring F to be set can never fire: that is a once-guard written backwards.
    for (const c of conds) {
      if (c.test === "flag" && c.op === "is" && !(trig.on === "flag_set" && trig.ref === c.ref) && doActs.some((x) => x.do === "set_flag" && x.ref === c.ref)) {
        c.op = "not";
        fix(`rule ${id}: guard on flag ${c.ref} was inverted; it now fires only while the flag is unset`);
      }
    }
    rules.push({ id, on: trig.on as Rule["on"], ref: trig.ref, n: trig.n, if: conds, do: doActs, once: trig.on === "timer" ? false : r.once === undefined ? true : bool(r.once, true) });
  }

  // Open worlds: a rule waiting on a flag nothing sets (a choice the dialogue never offered) can never fire.
  if (oc) {
    for (let i = rules.length - 1; i >= 0; i--) {
      const r = rules[i]!;
      if (r.on === "flag_set" && !ctx.flagsSet.has(r.ref)) (rules.splice(i, 1), fix(`rule ${r.id}: waits on flag ${r.ref}, which nothing sets; dropped`));
    }
  }

  /* ------------------------------------------------------------ progression */

  const rprog = o(sk.progression);
  let currency = t.item.resolve(rprog.currency);
  if (!currency) currency = items.find((x) => x.kind === "currency")?.id ?? "";
  if (currency) {
    const it = itemById.get(currency)!;
    if (it.kind !== "currency") (it.kind = "currency"), (it.ref = ""), (it.n = it.n || 1);
  }
  // Open worlds that pay mission rewards need money even without a shop.
  const hasShop = npcs.some((x) => x.shop.length) || (!!oc && oc.family !== "survival" && rawQuests.some((q) => num(o(q.mission).reward, 0) > 0));
  if (hasShop && !currency) {
    currency = addItem("coin", "Coin", "currency", "", "small shiny gold coin");
    itemById.get(currency)!.n = 1;
    fix("a shop exists but no currency did; added coins");
  }
  if (currency && !enemies.some((e) => e.drops.some((d) => d.item === currency)) && enemies.length) {
    for (const e of enemies.slice(0, 3)) if (e.drops.length < 3) e.drops.push({ item: currency, chance: 0.5 });
    fix(`currency ${currency} had no source; common enemies now drop it`);
  }
  let xp = bool(rprog.xp) || !!a.axes.implies?.xp;
  let draft = uniq(arr(rprog.draft).map((x) => t.upgrade.resolve(x)).filter(Boolean));
  if (xp && !draft.length) draft = upgrades.map((u) => u.id);
  if (xp && draft.length < 3) {
    for (const [stat, name, desc] of [["damage", "Sharper Edge", "Deal more damage."], ["move_speed", "Fleet Foot", "Move faster."], ["max_hp", "Hardy Heart", "More maximum health."], ["attack_speed", "Quick Hands", "Attack more often."]] as const) {
      if (draft.length >= 4) break;
      if (upgrades.some((u) => u.stat === stat)) continue;
      const id = t.upgrade.add(stat, name);
      upgrades.push({ id, name, desc, stat, amount: 15, maxStacks: 5 });
      draft.push(id);
    }
    fix("xp progression needs at least three upgrades to draft; added defaults");
  }
  if (!xp) draft = [];
  xp = xp && draft.length > 0;

  /* -------------------------------------------- 3. structural guarantees */

  // Bosses: placed in exactly one region each; boss regions carry a boss beat.
  const placed = new Set(regions.map((r) => r.boss).filter(Boolean));
  for (const b of bosses) {
    if (placed.has(b.id)) continue;
    const bb = briefBosses.find((x) => slug(x.name) === slug(b.name));
    const wanted = t.region.resolve(bb?.region);
    const host = (wanted && !regionById.get(wanted)!.boss ? regionById.get(wanted) : undefined) ?? [...regions].reverse().find((r) => !r.boss);
    if (host) {
      host.boss = b.id;
      placed.add(b.id);
      fix(`boss ${b.id} had no arena; placed in ${host.id}`);
    }
  }
  for (let i = bosses.length - 1; i >= 0; i--) {
    if (!placed.has(bosses[i]!.id)) {
      fix(`boss ${bosses[i]!.id} could not be placed (more bosses than regions); dropped`);
      bosses.splice(i, 1);
    }
  }
  const bossIdsLive = new Set(bosses.map((b) => b.id));
  for (const r of regions) {
    if (r.boss && !bossIdsLive.has(r.boss)) r.boss = "";
    const hasBeat = r.beats.some((b) => b.beat === "boss");
    if (r.boss && !hasBeat) {
      const exitAt = r.beats.findIndex((b) => b.beat === "exit");
      r.beats.splice(exitAt >= 0 ? exitAt : r.beats.length, 0, { beat: "boss", ref: r.boss });
    }
    if (!r.boss && hasBeat) {
      r.beats = r.beats.map((b): Region["beats"][number] => (b.beat === "boss" ? { beat: enemies.length ? "miniboss" : "rest", ref: "" } : b));
      fix(`region ${r.id}: boss beat without a boss became a miniboss`);
    }
    for (const b of r.beats) if (b.beat === "boss") b.ref = r.boss;
    // One boss arena per region: keep the last boss beat (the climax).
    const lastBossAt = r.beats.map((b) => b.beat).lastIndexOf("boss");
    r.beats = r.beats.filter((b, i) => b.beat !== "boss" || i === lastBossAt);
  }
  // A side arena with a boss has one boss: no other fight beat before its waves or boss beat (round C #229).
  if (!oc) oneBossPerArena(regions, fix);

  // NPCs appear in their region's beats.
  for (const npc of npcs) {
    const r = regionById.get(npc.region)!;
    if (r.beats.some((b) => (b.beat === "npc" || b.beat === "shop") && b.ref === npc.id)) continue;
    const at = Math.min(r.beats.findIndex((b) => b.beat === "intro") + 1, r.beats.length);
    r.beats.splice(at, 0, { beat: npc.shop.length ? "shop" : "npc", ref: npc.id });
  }
  // Shop beats name a shopkeeper in this region, or fall back to a plain NPC beat.
  for (const r of regions) {
    for (const b of r.beats) {
      if (b.beat !== "shop") continue;
      const keeper = npcs.find((x) => x.id === b.ref && x.shop.length) ?? npcs.find((x) => x.region === r.id && x.shop.length);
      if (keeper) b.ref = keeper.id;
      else b.beat = b.ref ? "npc" : "rest";
    }
  }

  // Enemy mixes: regions with combat beats get enemies; town layouts get none.
  const order = regionOrder({ regions, start });
  const briefEnemies = list(brief.enemies);
  for (const r of regions) {
    if (r.layout === "top_town") {
      r.enemies = [];
      continue;
    }
    const needs = r.beats.some((b) => COMBAT_BEATS.has(b.beat)) || r.layout.endsWith("arena") || r.layout === "top_chambers" || r.layout === "top_dungeon";
    if (!needs || r.enemies.length || !enemies.length) continue;
    const named = briefEnemies.filter((e) => t.region.resolve(e.region) === r.id).map((e) => t.enemy.resolve(e.name)).filter(Boolean);
    const target = clamp(Math.round(r.difficulty / 2), 1, 5);
    const byTier = [...enemies].sort((x, y) => Math.abs(x.toughness - target) - Math.abs(y.toughness - target)).map((e) => e.id);
    const pick = uniq([...named, ...byTier]).slice(0, 3);
    r.enemies = pick.map((id, j) => ({ enemy: id, weight: j === 0 ? 3 : 1.5 }));
    fix(`region ${r.id}: no enemy mix arrived; chose ${pick.join(", ")} by tier`);
  }
  // Every enemy appears somewhere (or is a minion / spawned by a rule), else it is dead weight.
  const usedEnemy = new Set<string>();
  for (const r of regions) for (const m of r.enemies) usedEnemy.add(m.enemy);
  for (const e of enemies) if (e.minion) usedEnemy.add(e.minion);
  for (const b of bosses) for (const p of b.phases) for (const at of p.attacks) if (at.minion) usedEnemy.add(at.minion);
  for (const r of rules) for (const ac of r.do) if (ac.do === "spawn_enemy") usedEnemy.add(ac.ref);
  // Open worlds: faction members (the law's ranks, gangs) and mission spawns appear without a region mix.
  if (oc) {
    for (const f of oc.raw.factions) for (const m of [...(Array.isArray(f.members) ? f.members : []), ...list(f.ranks).map((r) => r.enemy)]) usedEnemy.add(t.enemy.resolve(m));
    for (const q of quests) for (const st of q.stages) for (const ac of st.begin ?? []) usedEnemy.add(ac.do === "spawn_vehicle" ? ac.text : ac.do === "spawn_enemy" ? ac.ref : "");
  }
  for (const e of enemies) {
    if (usedEnemy.has(e.id)) continue;
    const target = order.map((id) => regionById.get(id)!).find((r) => r.layout !== "top_town" && r.enemies.length < 6 && Math.abs(r.difficulty / 2 - e.toughness) <= 1.5) ?? order.map((id) => regionById.get(id)!).find((r) => r.layout !== "top_town" && r.enemies.length < 6);
    if (target) target.enemies.push({ enemy: e.id, weight: 1 });
  }

  // Waves beats need wave settings, and enemies to fill them.
  for (const r of regions) {
    if (!r.enemies.length) {
      if (r.waves || r.beats.some((b) => b.beat === "waves")) fix(`region ${r.id}: waves without any enemies; removed`);
      r.beats = r.beats.filter((b) => b.beat !== "waves");
      delete r.waves;
      continue;
    }
    if (r.beats.some((b) => b.beat === "waves") && !r.waves) {
      r.waves = { count: a.axes.length === "long" ? 10 : a.axes.length === "standard" ? 7 : 5, seconds: 30 };
    }
    if (r.waves && !r.beats.some((b) => b.beat === "waves")) {
      const at = r.beats.findIndex((b) => b.beat === "boss" || b.beat === "exit");
      r.beats.splice(at >= 0 ? at : r.beats.length, 0, { beat: "waves", ref: "" });
    }
  }
  // A boss rush has no waves to outlast: a survive stage would be a wait (round C #228).
  if (rush) {
    for (const q of quests) {
      const kept = q.stages.filter((st) => st.objective.type !== "survive");
      if (!kept.length || kept.length === q.stages.length) continue;
      q.stages = kept;
      fix(`quest ${q.id}: a boss rush has no waves; its survive stage is left out`);
    }
  }
  if (ctx.waves) fitSurviveStages(regions, quests, fix);

  /* ------------------------------------------------------------ open world */

  // Tables, closure and the mission graph (docs/OPENWORLD.md). Before the win condition, which names the finale.
  const ow = oc ? buildOpenWorld() : null;
  function buildOpenWorld() {
    const c = oc!;
    const vehicles = buildVehicles(c, ctx);
    const factions = buildFactions(c, ctx);
    const peds = buildPeds(c, ctx);
    const blocks = buildBlocks(c, ctx, items);
    const recipes = buildRecipes(c, ctx, fix, blocks);
    const s = { weapons, items, enemies, npcs, regions, objects, quests, player, start, vehicles, factions, blocks, recipes };
    if (c.family !== "survival") closeSandbox(c, ctx, s, fix);
    carryShopHeals(s, fix);
    if (c.family === "survival" || c.family === "both") closeSurvival(ctx, s, addItem, fix);
    const home = ensureHome(c, ctx, regions, start, fix);
    const open = openBlock(c, ctx, { vehicles, factions }, home);
    // A mission that opens by going where it is offered loses that stage (issue #78).
    dropRouteToGiver(quests, { npcs, regions, rules }, fix);
    closeMissions(quests, ctx, { spec: { npcs, regions, items, enemies, bosses, objects, start, player, vehicles, dialogues, rules }, home, startVehicle: open.startVehicle,
      ...(blocks.length ? { drops: new Set(blocks.filter((b) => b.abundance > 0).flatMap((b) => b.drops.map((d) => d.item))), crafted: new Set(recipes.map((r) => r.item)) } : {}) }, fix);
    // A district the story says a mission opens is sealed behind the flag that mission sets (issue #22).
    sealPromised(regions, start, quests, npcs, fix);
    // World-shape issues V1 reports (seal kinds, one crossing per seal, no rep gate at home), repaired in code.
    fixSeals(regions, start, items, quests, fix, { layout: open.layout, vehicles });
    // What the main chain must have can be had: put down what nothing gives, price what only shops sell low.
    settleRecipeInputs({ player, npcs, quests, objects, enemies, bosses, regions, recipes, blocks }, fix, animalGives(c, ctx, items));
    settleMissionItems({ player, npcs, quests, objects, enemies, bosses, regions, recipes, blocks, rules }, home, fix, animalGives(c, ctx, items, true));
    // An altar written as a giver (its item has no source anywhere) gives: it asks for nothing and its stage hands the item over (#169).
    // After the line above, which puts down an offering a collect stage asks for: that altar is a real one and keeps taking it.
    settleGivingAltars({ items, player, npcs, quests, objects, enemies, bosses, regions, recipes, blocks, rules, dialogues }, fix, animalGives(c, ctx, items));
    settleChoices({ quests, npcs, dialogues } as Parameters<typeof settleChoices>[0], fix);
    settleStages({ player, npcs, quests, objects, enemies, bosses, regions, recipes, blocks, factions, vehicles, dialogues, open, rules } as Parameters<typeof settleStages>[0], fix);
    // A vehicle the story asks to buy is not handed over first, and costs more than the first prize (#250).
    settleBoughtVehicles({ items, npcs, quests }, fix);
    // A mission that teleports the player into a district sealed until a later mission opens the way in itself (#290).
    settleSealedTeleports({ quests, regions, start, open, objects }, fix);
    // #90: a default "Drive to" line takes the game's own word (a game of mounts rides, a game of boats sails).
    rideWords(quests, { vehicles, open });
    // The survival tool ladder meets rung by rung once the seals are final: each needed tool can be made from what
    // the tier below mines in the districts open by then (issue #34; the closure only broke the first rung).
    if (blocks.length) for (const m of alignToolLadder({ items, npcs, quests, player, start, regions, blocks, recipes, rules, objects })) fix(m);
    // A story stage whose item only a later mission gives or that needs itself first, at that stage (issue #216).
    if (blocks.length) for (const m of breakStageCycles({ items, npcs, quests, player, start, regions, blocks, recipes, objects } as Parameters<typeof breakStageCycles>[0])) fix(m);
    // A story stage that gathers from a block no tool the player can make by then mines (issue #279).
    if (blocks.length) settleStageTools({ items, npcs, quests, player, start, regions, blocks, recipes, objects, rules, dialogues } as Parameters<typeof settleStageTools>[0], fix);
    describePlannedTools(c, items, blocks);
    // A material the first stages need that only sources that run out give gets a block mined by hand (round D, Last Ferry Out).
    if (blocks.length) settleRunsDry({ items, npcs, quests, player, start, regions, blocks, recipes, objects, dialogues, open } as Parameters<typeof settleRunsDry>[0], fix);
    // "Ring the 3 Calm Bells" is each bell once, not the first bell three times (issue #84).
    splitSiblingActivates(quests, objects, fix, rules);
    // Gates nothing opens: the opener goes to the mission before the first one that needs the way, or the gate goes.
    openOrphanGates({ player, npcs, quests, objects, enemies, bosses, regions, recipes, blocks, dialogues, rules } as Parameters<typeof openOrphanGates>[0], fix);
    // The place the story ends in is shut until the story opens it; a key opens something or is a plain item.
    sealFinale({ regions, quests, items, npcs, objects, start, open, dialogues }, fix);
    // Exploration, street life, needs, animals, crops, jobs, places to buy and companions (docs/FLESHOUT.md).
    const flesh = buildFlesh(c, ctx, { player, items, npcs, regions, quests, peds, blocks, vehicles, factions, enemies, weapons, start, open }, fix);
    // The story bible: acts, endings and the rival; each mission's act; the characters' barks.
    const story = buildStory(c, ctx, { quests, npcs, dialogues, rules }, fix);
    if (story) open.story = story;
    // The choice an ending reads is put to the player by a story mission before the end (issue #40).
    if (story?.endings.length) settleEndingChoices({ quests, npcs, dialogues, rules, regions, objects, enemies, bosses, open } as unknown as Parameters<typeof settleEndingChoices>[0], fix);
    // A rule reading a choice flag nothing sets runs on the option that names it; an option gives an item once (#40).
    settleChoiceEffects({ quests, npcs, dialogues, rules, objects }, fix);
    if (story?.endings.length) {
      const shape = { quests, npcs, dialogues, rules, regions, objects, enemies, bosses, open } as unknown as Parameters<typeof settleForcedEndings>[0];
      settleForcedEndings(shape, fix);
      rules.splice(0, rules.length, ...shape.rules);
    }
    buildBarks(narr.barks, ctx, npcs, quests, fix, open.story?.acts.length ?? 0);
    return { vehicles, factions, peds, blocks, recipes, open, ...flesh };
  }

  // "Light the braziers" written with pylons: a pylon cannot be used, so the stage could never be done.
  lightPylons({ quests, objects }, fix);

  /* --------------------------------------------------------- win and lose */

  const rwin = { ...o(sk.win) };
  // An open world is won by finishing its finale mission: a boss the finale
  // does not fight leaves a finished story that never ends, and a flag or boss win outside the finale lets the
  // game be won around the story (study round A, sky-shepherd-01 and ringside-couriers-03). A final boss still
  // stands in the way: the finale gets its defeat stage below unless the creator asked for no fighting.
  const openFinale = oc ? quests.find((q) => q.mission?.kind === "finale") : undefined;
  const openLast = openFinale?.stages[openFinale.stages.length - 1]?.objective;
  // A boss win agrees with the finale when defeating that boss is the finale's last stage: it is kept as written.
  const bossAgrees = str(rwin.kind) === "boss" && openLast?.type === "defeat" && openLast.ref === t.boss.resolve(rwin.ref);
  if (openFinale && !bossAgrees) {
    const was = str(rwin.kind || "quest");
    if (was !== "quest") fix(`win: an open world is won by its finale; the ${was} win${str(rwin.ref) ? ` (${str(rwin.ref)})` : ""} became finishing "${openFinale.title}"`);
    rwin.kind = "quest";
    rwin.ref = openFinale.id;
  }
  let winKind = (["quest", "boss", "flag", "survive"].includes(str(rwin.kind)) ? rwin.kind : "quest") as GameSpec["win"]["kind"];
  let winRef = "";
  let winN = 0;
  const lastBoss = () => [...order].reverse().map((id) => regionById.get(id)!.boss).find(Boolean) ?? "";
  if (winKind === "quest") {
    winRef = t.quest.resolve(rwin.ref);
    const mainQ = quests.find((q) => q.id === winRef) ?? quests.find((q) => q.main);
    if (mainQ) winRef = mainQ.id;
    else if (bosses.length) (winKind = "boss"), (winRef = lastBoss()), fix("win: no main quest; won by defeating the final boss");
    else {
      const last = regionById.get(order[order.length - 1]!)!;
      const id = t.quest.add("journey", "The Journey");
      quests.unshift({ id, title: "The Journey", desc: "", main: true, auto: true, stages: [{ text: clip(`Reach ${last.name}`, 80), objective: { type: "reach", ref: last.id, to: "", n: 1 }, then: [] }], rewards: [], next: "" });
      winRef = id;
      fix("win: no quest or boss; added a main quest to reach the last region");
    }
  }
  if (winKind === "boss") {
    winRef = t.boss.resolve(rwin.ref) || winRef || lastBoss();
    if (!winRef || !bossIdsLive.has(winRef)) {
      winKind = "survive";
      fix("win: boss missing; switched to survival");
    }
  }
  if (winKind === "flag") {
    winRef = slug(rwin.ref, "");
    if (!winRef || !ctx.flagsSet.has(winRef)) {
      const mainQ = quests.find((q) => q.main);
      if (mainQ) (winKind = "quest"), (winRef = mainQ.id);
      else if (bosses.length) (winKind = "boss"), (winRef = lastBoss());
      else winKind = "survive";
      fix(`win: flag "${str(rwin.ref)}" is never set; switched to ${winKind}`);
    }
  }
  if (winKind === "survive") {
    winRef = "";
    winN = clamp(num(rwin.n, 0) || (a.axes.length === "long" ? 600 : a.axes.length === "standard" ? 420 : 300), 30, 3600);
  }
  const mainQuest = winKind === "quest" ? quests.find((q) => q.id === winRef) : undefined;
  if (mainQuest) {
    mainQuest.main = true;
    // The final boss must stand between the player and the win: if the main quest never asks for it, it does now.
    const finalBoss = lastBoss();
    const chain = [mainQuest, ...quests.filter((q) => q.main && q !== mainQuest)];
    // A peaceful open world (combat "none" on the sheet) is not handed a boss fight its finale never asked for.
    if (finalBoss && !(openFinale && !combatOn) && !chain.some((q) => q.stages.some((st) => st.objective.type === "defeat" && st.objective.ref === finalBoss))) {
      const b = bosses.find((x) => x.id === finalBoss)!;
      const stage = { text: clip(`Defeat ${b.name}`, 80), objective: { type: "defeat" as const, ref: finalBoss, to: "", n: 1 }, then: [] };
      if (mainQuest.stages.length >= 8) mainQuest.stages[7] = stage;
      else mainQuest.stages.push(stage);
      fix(`main quest ${mainQuest.id} never asked for the final boss ${finalBoss}; added a stage`);
    }
  }
  // After the boss stage: a win action before the finale's last stage would skip it.
  if (openFinale) finaleOnlyWins(quests, fix);

  // Quests must be startable: auto, chained, or started by an action somewhere.
  const started = new Set<string>();
  const scanStarts = (acts: { do: string; ref: string }[]) => acts.forEach((x) => x.do === "start_quest" && started.add(x.ref));
  for (const q of quests) (q.next && started.add(q.next), scanStarts(q.rewards), q.stages.forEach((s) => scanStarts(s.then)));
  for (const d of dialogues) for (const nd of d.nodes) (scanStarts(nd.do), nd.choices.forEach((c) => scanStarts(c.do)));
  for (const r of rules) scanStarts(r.do);
  for (const q of quests) {
    // Missions are offered by their givers on the map, never auto-started.
    if (!q.auto && !started.has(q.id) && !q.mission) {
      q.auto = true;
      fix(`quest ${q.id} was never started; made it start automatically`);
    }
  }

  /* ----------------------------------------------------- lock and key */

  const draftSpec = (): GameSpec =>
    ({ regions, start, player, items, objects, npcs, dialogues, quests, rules, bosses, enemies, ...(ow ? { blocks: ow.blocks, recipes: ow.recipes } : {}) } as unknown as GameSpec);
  const laterAbilities = arr(bp.laterAbilities).map((x) => abilityFor(view, x)).filter(Boolean);
  for (let pass = 0; pass < 12; pass++) {
    const s = solve(draftSpec());
    const lock = s.locked[0] ?? s.lockedObjects.map((x) => ({ from: x.region, to: x.id, gate: x.gate }))[0];
    if (!lock) break;
    const src = regionById.get(lock.from)!;
    const g = lock.gate;
    const place = (item: string) => {
      const at = src.beats.findIndex((b) => b.beat === "key_door" || b.beat === "exit" || b.beat === "boss");
      src.beats.splice(at >= 0 ? at : src.beats.length, 0, { beat: "treasure", ref: item });
      fix(`lock and key: ${lock.from} -> ${lock.to} needs ${g.kind} "${g.ref}"; placed it as treasure in ${lock.from}`);
    };
    if (g.kind === "key" || g.kind === "items") {
      place(g.ref);
    } else if (g.kind === "ability") {
      const relic = items.find((x) => x.kind === "ability" && x.ref === g.ref);
      if (relic) place(relic.id);
      else if (laterAbilities.includes(g.ref) || pass < 6) {
        const name = `${ABILITY_ITEM_NAMES[g.ref] ?? titleCase(g.ref)}`;
        place(addItem(`${g.ref}_relic`, name, "ability", g.ref, `${name.toLowerCase()}, glowing relic`));
      } else dropGate(lock, regions, objects, fix);
    } else {
      dropGate(lock, regions, objects, fix);
    }
  }

  /* ------------------------------------------------ wave rewards (#109) */

  if (!oc) settleWaveRewards(draftSpec(), fix);

  /* -------------------------------------------------- item count supply */

  // Every "collect n" / "deliver n" objective and "items" gate needs n copies to exist. Shops and enemy
  // drops are repeatable sources; otherwise count placed copies and add treasure beats for any shortfall.
  {
    // Open worlds: what blocks drop and recipes make can be had again and again.
    const renewable = (item: string) => !!ow && (ow.blocks.some((b) => b.abundance > 0 && b.drops.some((d) => d.item === item)) || ow.recipes.some((r) => r.item === item));
    const need = new Map<string, number>();
    const handed = new Map<string, number>();
    const want = (item: string, n: number) => item && need.set(item, Math.max(need.get(item) ?? 0, n));
    const acts = [...rules.flatMap((r) => r.do), ...quests.flatMap((q) => [...q.rewards, ...q.stages.flatMap((s) => [...s.then, ...(s.begin ?? [])])]), ...dialogues.flatMap((d) => d.nodes.flatMap((n) => [...n.do, ...n.choices.flatMap((c) => c.do)]))];
    const written = (item: string, beats: readonly string[]) => player.items.filter((x) => x.item === item).reduce((s, x) => s + x.n, 0)
      + regions.reduce((s, r) => s + r.beats.filter((b) => beats.includes(b.beat) && b.ref === item).length, 0)
      + objects.filter((o) => o.item === item && ["chest", "pickup", "breakable"].includes(o.type)).length
      + acts.filter((x) => (x.do === "give_item" || x.do === "spawn_item") && x.ref === item).reduce((s, x) => s + Math.max(1, x.n), 0);
    // Big collections are where specs and built worlds disagree: keep required counts small.
    const kept = (item: string, n: number) => n <= MAX_REQUIRED_COPIES || renewable(item) || written(item, ["treasure", "secret"]) >= n;
    for (const q of quests) for (const st of q.stages) if (st.objective.type === "collect" || st.objective.type === "deliver") {
      if (!kept(st.objective.ref, st.objective.n)) {
        fix(`quest ${q.id}: needed ${st.objective.n} ${st.objective.ref}; lowered to ${MAX_REQUIRED_COPIES}`);
        fix(countLine(q.title, st.objective.n, MAX_REQUIRED_COPIES, items.find((i) => i.id === st.objective.ref)?.name ?? st.objective.ref));
        st.objective.n = MAX_REQUIRED_COPIES;
      }
      want(st.objective.ref, st.objective.n);
      if (!ow && a.sim === undefined && st.objective.type === "deliver") {
        handed.set(st.objective.ref, (handed.get(st.objective.ref) ?? 0) + st.objective.n);
        want(st.objective.ref, handed.get(st.objective.ref)!);
      }
    }
    for (const g of [...regions.flatMap((r) => r.connections), ...objects].map((x) => x.gate)) if (g?.kind === "items") {
      if (!kept(g.ref, g.n)) (fix(`items gate on ${g.ref} lowered from ${g.n} to ${MAX_REQUIRED_COPIES}`), (g.n = MAX_REQUIRED_COPIES));
      want(g.ref, g.n);
    }
    for (const [item, n] of need) {
      const repeatable = npcs.some((x) => x.shop.some((s) => s.item === item)) || enemies.some((e) => e.drops.some((d) => d.item === item)) || bosses.some((b) => b.drops.some((d) => d.item === item)) || renewable(item);
      if (repeatable) continue;
      // The world generator fills a secret with the game's bonus pickup and ignores its ref
      // (worldgen content.secretItem), so an item a quest or gate needs, written as a secret, would
      // never be placed: it becomes a treasure in the same place (the smoke detective's Pawn Ticket).
      for (const r of regions) for (const b of r.beats) if (b.beat === "secret" && b.ref === item) {
        b.beat = "treasure";
        fix(`region ${r.id}: secret ${item} is needed by a quest or a gate; now a treasure there, which the world places`);
      }
      const have = written(item, ["treasure"]);
      if (have >= n) continue;
      // Spread the missing copies over the regions the player passes through before the last one.
      const route = order.map((id) => regionById.get(id)!).filter((r, i, all) => i < all.length - 1 || all.length === 1);
      for (let k = 0; k < n - have; k++) {
        const r = route[k % route.length]!;
        const at = r.beats.findIndex((b) => b.beat === "boss" || b.beat === "exit");
        r.beats.splice(at >= 0 ? at : r.beats.length, 0, { beat: "treasure", ref: item });
      }
      fix(`item ${item}: ${n} needed but ${have} placed; added ${n - have} as treasure`);
    }
  }

  /* ----------------------------------------------------- time to kill */

  // Open worlds: the player meets the finale with the best weapon the game offers (an arsenal), not the starting fists.
  const ttkPlayer = oc ? { ...player, primary: [...weapons].filter((w) => w.kind !== "none" && w.kind !== "heal_pulse").sort((x, y) => y.damage - x.damage)[0]?.id ?? player.primary } : player;
  capTimeToKill({ view, player: ttkPlayer, weapons, items, enemies, bosses, regions, difficulty: decidedDifficulty(a.axes, brief.difficulty) }, fix);

  /* ------------------------------------------------------ gate semantics */

  // Key gates need key items; a gate on any other kind of item means "holds it" (items gate, not consumed).
  // Clear gates need a player who can deal damage.
  const canDamage = [player.primary, player.secondary, player.special].some((w) => {
    const k = weapons.find((x) => x.id === w)?.kind;
    return !!k && k !== "none" && k !== "heal_pulse";
  });
  const gates = [...regions.flatMap((r) => r.connections), ...objects].filter((x) => x.gate);
  for (const g of gates) {
    const gate = g.gate!;
    if (gate.kind === "key" && itemById.get(gate.ref)?.kind !== "key") {
      gate.kind = "items";
      gate.n = 1;
    }
    if (gate.kind === "clear" && !canDamage) {
      delete g.gate;
      fix("a clear gate in a game where the player cannot fight was removed");
    } else if (gate.kind === "flag" && !ctx.flagsSet.has(gate.ref)) {
      delete g.gate;
      fix(`a gate on flag ${gate.ref}, which nothing sets, was removed`);
    }
  }

  /* -------------------------------------------------- 4. beats final pass */

  // Ability items are taught right after they are found.
  for (const r of regions) {
    for (let i = 0; i < r.beats.length; i++) {
      const b = r.beats[i]!;
      const it = b.beat === "treasure" ? itemById.get(b.ref) : undefined;
      if (it?.kind !== "ability") continue;
      const prevTeach = r.beats.findIndex((x, j) => j < i && x.beat === "teach" && x.ref === it.ref);
      if (prevTeach >= 0) (r.beats.splice(prevTeach, 1), i--);
      if (!r.beats.some((x, j) => j > i && x.beat === "teach" && x.ref === it.ref)) r.beats.splice(i + 1, 0, { beat: "teach", ref: it.ref });
    }
  }

  for (const r of regions) {
    // Districts of an open world are one seamless map: no entry stretch and no exit beat of their own.
    if (r.layout === "top_open") continue;
    if (!r.beats.length || r.beats[0]!.beat !== "intro") r.beats.unshift({ beat: "intro", ref: "" });
    if (r.connections.some((c) => order.indexOf(c.to) > order.indexOf(r.id)) && !r.beats.some((b) => b.beat === "exit")) r.beats.push({ beat: "exit", ref: "" });
    if (r.beats.length > MAX_BEATS) r.beats = trimBeats(r.beats);
  }

  /* --------------------------------------------------------- checklist */

  const checklist: ChecklistItem[] = [];
  const usedCheck = new Set<string>();
  for (const c of list(brief.checklist).slice(0, 16)) {
    const item = normCheck(c, ctx, bosses);
    if (!item) continue;
    const id = uniqueSlug(slug(`c_${item.check}_${item.ref || item.n || checklist.length}`), usedCheck);
    checklist.push({ ...item, id });
  }

  // The prompt says the player is alone (#102): a manual line the review reads.
  if (a.axes.solitary && checklist.length < 16) checklist.push({ id: uniqueSlug("c_solitary", usedCheck), text: SOLITARY_CHECK, check: "manual", ref: "", n: 0 });
  // Engagement floor for games with fighting: enemies to face, and a boss where the genre's climax is one.
  if (combatOn) {
    const has = (check: string) => checklist.some((c) => c.check === check);
    if (!has("min_enemies")) checklist.push({ id: "c_engaging_enemies", text: "Enemies to fight or dodge across the game.", check: "min_enemies", ref: "", n: 3 });
    const bosslessGenres = ["precision_platformer", "stealth_puzzle", "collectathon", "cozy_exploration", "survivor_arena"];
    if (!has("has_boss") && !has("boss_min_phases") && !bosslessGenres.includes(a.axes.genre)) checklist.push({ id: "c_engaging_boss", text: "A boss fight as the climax.", check: "has_boss", ref: "", n: 0 });
    checklist.splice(16);
  }

  /* --------------------------------------------------------------- text */

  for (const d of list(tab.items)) {
    const it = itemById.get(t.item.resolve(d.id));
    if (it && !it.desc) it.desc = clip(d.desc, 140);
  }
  const look: Look = normLook(o(tab.look), a.axes);
  const title = clip(brief.title || "Untitled Adventure", 60);
  const spec = {
    version: 1,
    meta: {
      title,
      tagline: clip(tab.tagline || brief.tagline || "", 120),
      synopsis: clip(tab.synopsis || [brief.fantasy, brief.loop].filter(Boolean).join(" ") || title, 400),
      seed: Math.max(0, Math.floor(num(a.seed, 1))),
      view,
      // Open worlds render in 3D on capable devices (the player falls back to 2D).
      render: oc ? "3d" : "2d",
      tone: clip(brief.tone || a.axes.tone, 80),
      // The design sheet's answers decide length, difficulty and camera in code (authoring/axes.ts).
      minutes: specMinutes(a.axes, brief.minutes, !!oc),
      difficulty: decidedDifficulty(a.axes, brief.difficulty),
      ...decidedCamera(a.axes, !!oc),
    },
    brief: {
      loop: clip(brief.loop || "Explore, fight and grow stronger.", 300),
      fantasy: clip(brief.fantasy || "", 200),
      twist: clip(brief.twist || "", 200),
      checklist,
    },
    look,
    player,
    weapons,
    enemies,
    bosses,
    npcs,
    items,
    upgrades,
    objects,
    regions,
    start,
    quests,
    dialogues,
    rules,
    behaviors,
    progression: { currency, xp, draft },
    // Open-world tables appear only when they have entries (a survival game has no vehicles).
    ...(ow ? { ...nonEmpty({ vehicles: ow.vehicles, factions: ow.factions, peds: ow.peds, blocks: ow.blocks, recipes: ow.recipes, creatures: ow.creatures, jobs: ow.jobs, properties: ow.properties }), open: ow.open } : {}),
    win: { kind: winKind, ref: winRef, n: winN, text: winText || clip(`${title}: complete.`, 240) },
    lose: { death: deathRule(a.axes, !!oc, o(sk.lose).death, fix), timeLimit: clamp(num(o(sk.lose).timeLimit, 0), 0, 7200), text: clip(tab.loseText || "Not this time.", 240) },
    text: {
      goal: clip(tab.goal, 200),
      intro: arr(tab.intro).map((x) => clip(x, 200)).filter(Boolean).slice(0, 4),
      hints: list(tab.hints).map((h) => ({ about: slug(h.about, "move"), text: clip(h.text, 120) })).filter((h) => h.text).slice(0, 8),
    },
  };
  // #220: a new regional game built in runs gets a small fixed set of run worlds, each proven by the bots.
  const runs = a.runs !== undefined ? a.runs : runWorlds(a.axes, !!oc, spec as unknown as GameSpec);
  if (runs >= 2) {
    (spec.meta as GameSpec["meta"]).runs = runs;
    if (a.runs === undefined) fix(`meta: ${runs} run worlds: after a fall the next run starts in rebuilt rooms`);
  }
  // What needs the whole spec: new mission objectives, event kinds, purchases, acts (open/flesh/settle.ts).
  // A job stage that names no job runs the one its words name (issue #77).
  if (ow) resolveJobRefs(spec as unknown as GameSpec, fix);
  // A tame stage that names no animal tames the one its mission means; no mount before the mission gives it (#82).
  if (ow) resolveTameRefs(spec as unknown as GameSpec, fix);
  // A ride stage in a world where no ride stands anywhere gives its ride at its start (issue #169).
  // A city world on a land map that puts the player in a boat: the missions' rides move to land (issue #268).
  if (ow) settleBoatRides(spec as unknown as GameSpec, fix);
  // A district reached only through a dungeon whose door is in another district gets a crossing to it (issue #268).
  if (ow) settleDistrictsBehind(spec as unknown as GameSpec, fix);
  if (ow) settleRides(spec as unknown as GameSpec, fix);
  // A hunt for the collectible counts the collectible; its text names no total (issue #128).
  if (ow) settleCollectibleHunts(spec as unknown as GameSpec, fix, !oc?.settings);
  if (ow) settleFlesh(spec as unknown as GameSpec, oc, fix);
  if (ow) settleAnimals(spec as unknown as GameSpec, fix);
  // Every item a mission stage asks for has a source the game can play: an animal, else a pickup the stage puts down (open/sources.ts).
  if (ow) settleSources(spec as unknown as GameSpec, fix);
  // A district has no waves: every building in it would start a wave fight (issue #212).
  if (ow) settleDistrictWaves(spec as unknown as GameSpec, fix);
  // Companions join once the story has met them; one enemy kind belongs to one faction (issue #80).
  if (ow) (settleCompanionTiming(spec as unknown as GameSpec, fix), settleFactionMembers(spec as unknown as GameSpec, fix));
  // A story key's only source is the mission that gives it (issue #81).
  if (ow) settleKeySources(spec as unknown as GameSpec, fix);
  // One ammo item per gun, and every gun the player can hold can be loaded (open/ammo.ts).
  if (ow) settleAmmo(spec as unknown as GameSpec, fix);
  // A collect stage met before it begins (the currency, an item held from the start) is dropped (issue #83).
  if (ow) settleHeldCollects(spec as unknown as GameSpec, fix);
  if (ow) settleDistrictClears(spec as unknown as GameSpec, fix);
  if (ow) settleCollectedAgain(spec as unknown as GameSpec, fix);
  if (ow) settleNights(spec as unknown as GameSpec, fix);
  if (ow) settleNewPlaces(spec as unknown as GameSpec, fix);
  // Other stages met before they begin (a reach of where the stage before ended, a talk that was the hand-over before
  // it, a collect of what the mission handed over, a boss or district already done) go; some are made acts (open/met.ts).
  if (ow) settleMetStages(spec as unknown as GameSpec, fix);
  // Two places of one game never share a name (issue #79).
  if (ow) settlePlaceNames(spec as unknown as GameSpec, fix);
  // Two items never share a name in singular and plural (issue #111).
  if (ow) settleItemNames(spec as unknown as GameSpec, fix);
  if (!ow) settleMaking(spec as unknown as GameSpec, fix);
  pruneDangling(spec as unknown as GameSpec, fix);
  // A currency nothing spends is a collectible, not money (round B, Straw Sentinel).
  if (!ow) settleUnspentCurrency(spec as unknown as GameSpec, fix);
  // A conversation's advance_quest on the stage that talking to that person already passes (#35).
  dropSpentAdvances(spec as unknown as GameSpec, fix);
  // Regional games: a conversation does not take an item a deliver stage hands to the same person (round B hotel).
  if (!ow) dropDoubleTakes(spec as unknown as GameSpec, fix);
  // A regional game that promises no fighting places no enemy: every one of them hurts (#127). A stealth
  // puzzle is built on guards to get past: its brief carries that, and its guards stay (guardsKept).
  {
    const g = spec as unknown as GameSpec;
    const guarded = g.enemies.some((e) => e.archetype === "guard") && !g.brief.checklist.some((c) => c.check === "uses_archetype" && c.ref === "guard");
    if (!g.open && a.axes.genre === "stealth_puzzle" && guarded && promisesPeace(g) && g.brief.checklist.length < 16) {
      g.brief.checklist.push({ id: "c_uses_archetype_guard", text: "Guards to sneak past.", check: "uses_archetype", ref: "guard", n: 0 });
      fix("a stealth puzzle without fighting keeps its guards: checklist line uses_archetype guard added");
    }
  }
  calmPeace(spec as unknown as GameSpec, fix);
  // A chest with no item gives nothing; fill it from the unsourced item it names (#98).
  fillEmptyChests(spec as unknown as GameSpec, fix);
  // Regional games: a door the story opens is shut until it does (#66).
  if (!ow) gateStoryDoors(spec as unknown as GameSpec, fix);
  // Regional games: a clue the text says to show to someone gets that moment in their conversation (#64).
  if (!ow) buildClueShowing(spec as unknown as GameSpec, fix);
  // Regional games: a "rescue" that is a conversation does not promise a return (#106).
  if (!ow) honestRescues(spec as unknown as GameSpec, fix);
  // A region banner that opens with the region's name, which the HUD already shows above it (#145).
  stripBannerNames(spec as unknown as GameSpec, fix);
  // Regional games: a final choice whose options were meant to matter but all win gets a lose on its wrong options (#36).
  // Regional games: a final choice no conversation offers is offered by the person where the choice is (round B hotel).
  // Regional games: a mid-quest "choice" nothing reachable offers is a milestone written as a stage (#170).
  if (!ow) joinChoiceFlags(spec as unknown as GameSpec, fix);
  if (!ow) settleBossChoice(spec as unknown as GameSpec, fix);
  if (!ow) attachOrphans(spec as unknown as GameSpec, fix);
  if (!ow) dropHollowChoices(spec as unknown as GameSpec, fix);
  // Regional games: an accusation written in a conversation while the quest ends on another step becomes its last stage (#272).
  if (!ow) adoptAccusation(spec as unknown as GameSpec, fix);
  if (!ow) buildAccusation(spec as unknown as GameSpec, fix);
  if (!ow) settleChoiceAfterWin(spec as unknown as GameSpec, fix);
  if (!ow) decideChoices(spec as unknown as GameSpec, fix);
  if (!ow) endEveryOption(spec as unknown as GameSpec, fix);
  // Regional games: the accusation comes after every suspect is questioned and every clue found (stages).
  if (!ow) questionBeforeAccusing(spec as unknown as GameSpec, fix);
  // Regional games: an item a stage asks for that only an unreachable conversation gave gets a chest there (#170).
  if (!ow) sourceNeededItems(spec as unknown as GameSpec, fix);
  if (!ow && a.sim === undefined) settleGifts(spec as unknown as GameSpec, fix);
  if (ow) raiseSupply(spec as unknown as GameSpec, fix);
  // A boss rush offers the choice of upgrades after each boss but the last (round C #227).
  if (rush) offerPowerAfterBosses(spec as unknown as GameSpec, regionOrder({ regions, start }), fix);
  // Regional games: a defend game gets the defence it promised, and the fall of what it defends loses (#69).
  // Only for a game that will be played by the defend rules (SIM_DEFEND): under the older rules the pylon has 40
  // hit points and nothing comes for it while it is guarded, a defence the bots were never shown to win.
  if (!ow && (a.sim ?? SIM_VERSION) >= SIM_DEFEND) guardPylons(spec as unknown as GameSpec, fix);
  // New games with a defended pylon in a top arena are built with the generator that places it there (#69 d).
  (ow ? settleOpenGenVersion : settleGenVersion)(spec as unknown as GameSpec, a.sim === undefined);
  // Every new game is played, balanced and proven under the current simulation rules; a rebuild keeps its own.
  settleSimVersion(spec as unknown as GameSpec, a.sim);
  // A game of runs offers its choice of upgrades after every cleared room, from SIM_ROOM_CLEARED on (#221).
  if (!ow) offerUpgradeAfterRooms(spec as unknown as GameSpec, a.axes, fix);
  if (!ow && a.sim === undefined) gateFinale(spec as unknown as GameSpec, fix);
  placeFacts(spec as unknown as GameSpec, list(sk.facts).map((x) => ({ region: t.region.resolve(x.region), fact: str(x.fact) })), fix);
  if (!ow) placeReadings(spec as unknown as GameSpec, list(sk.readings).map((x) => ({ item: t.item.resolve(x.item), texts: arr(x.texts).map(str) })), fix);
  if (!ow) servedGiverRepeats(spec as unknown as GameSpec, fix);
  const built = parseSpec(spec);
  if (!ow && promisesPeace(built)) dropUnplaced(built, fix);
  return { spec: built, repairs: ctx.repairs };
}

/* =================================================================== helpers */

/** A percent stat's amount of 1 to 5 is a tier the model wrote, not a percent (round C, c-pf-07): UPGRADE_TIER_PCT. */
export function upgradePercent(stat: string, amount: number): number {
  if (!UPGRADE_TIER_STATS.includes(stat) || amount > 5 || amount !== Math.round(amount)) return amount;
  return UPGRADE_TIER_PCT[amount] ?? amount;
}

/**
 * Permadeath only when the skeleton asks for it and the creator chose a game of runs: the
 * "Short runs" structure on the design sheet or the roguelite genre (or a published game that
 * already had it, Axes.permadeath). A genre recipe that defaults to it (the survivor arena) or
 * the model asking for it alone is not enough: a first-time player who falls in wave 1
 * should not lose the whole run (issue #10). Open worlds always respawn.
 */
/**
 * #220: how many run worlds a new game gets (0: one world, as before). Only a regional game built in runs
 * (the structure or genre of runs, one life) whose every region is top_chambers: another seed rebuilds a
 * chambers floor (room sizes and walls, the foes in each room: their kinds, number and places) while the
 * order of the rooms, the chests and the people stay. Other layouts are not claimed.
 */
export function runWorlds(axes: Authoring["axes"], open: boolean, spec: Pick<GameSpec, "lose" | "regions">): number {
  if (open || spec.lose.death !== "permadeath") return 0;
  const inRuns = axes.structure === "runs" || axes.genre === "roguelite_chambers" || axes.secondaryGenre === "roguelite_chambers";
  if (!inRuns || !spec.regions.length || !spec.regions.every((r) => r.layout === "top_chambers")) return 0;
  return RUNS_DEFAULT;
}

export function deathRule(axes: Authoring["axes"], open: boolean, asked: unknown, fix: (msg: string) => void): GameSpec["lose"]["death"] {
  if (open) return "respawn";
  const chosen = !!axes.permadeath || axes.structure === "runs" || axes.genre === "roguelite_chambers" || axes.secondaryGenre === "roguelite_chambers";
  if (asked === "permadeath" && !chosen) fix("lose: permadeath was not the creator's choice; the player respawns at checkpoints");
  return asked === "permadeath" && chosen ? "permadeath" : "respawn";
}

/** Largest count a quest objective or items gate may require of one non-repeatable item the written game does not place that often. */
export const MAX_REQUIRED_COPIES = 6;
/** Hits with the player's best weapon: a boss fight should last roughly 40-90 s, an enemy a few seconds. */
export const MAX_BOSS_HITS_TARGET = 60;
export const MAX_ENEMY_HITS_TARGET = 8;

/**
 * Reject absurd time-to-kill up front with the same tables the sim uses:
 * lower toughness first, then raise the player's primary weapon damage.
 * Auto-balance in verify does the fine tuning afterwards.
 */
export function capTimeToKill(
  g: { view: View; player: GameSpec["player"]; weapons: Weapon[]; items: Item[]; enemies: Enemy[]; bosses: Boss[]; regions: Region[]; difficulty: GameSpec["meta"]["difficulty"] },
  fix: (m: string) => void,
): void {
  const dmg = () => playerHitDamage({ meta: { view: g.view }, player: g.player, weapons: g.weapons, items: g.items } as unknown as GameSpec);
  if (dmg() === 0) return;
  const setting = DIFFICULTY_SETTING[g.difficulty];
  const regionOfBoss = (id: string) => g.regions.find((r) => r.boss === id);
  const enemyDifficulty = (id: string) => Math.max(1, ...g.regions.filter((r) => r.enemies.some((m) => m.enemy === id)).map((r) => r.difficulty));
  const bossHits = (b: Boss) => (t5(BOSS_HP, b.toughness) * difficultyHpMul(regionOfBoss(b.id)?.difficulty ?? 5) * setting.enemyHp) / dmg();
  const enemyHits = (e: Enemy) => (t5(ENEMY_HP, e.toughness) * difficultyHpMul(enemyDifficulty(e.id)) * setting.enemyHp) / dmg();
  const primary = g.weapons.find((w) => w.id === g.player.primary);
  const raise = (why: string) => {
    if (!primary || primary.damage >= 5 || primary.kind === "none" || primary.kind === "heal_pulse") return false;
    primary.damage++;
    fix(`weapon ${primary.id}: damage tier raised to ${primary.damage} (${why})`);
    return true;
  };
  for (const b of g.bosses) {
    for (let guard = 0; guard < 8 && bossHits(b) > MAX_BOSS_HITS_TARGET; guard++) {
      if (b.toughness > 1) {
        b.toughness--;
        fix(`boss ${b.id}: toughness lowered to ${b.toughness} (about ${Math.ceil(bossHits(b))} hits to defeat)`);
      } else if (!raise(`boss ${b.id} took too many hits`)) break;
    }
  }
  for (const e of g.enemies) {
    for (let guard = 0; guard < 5 && enemyHits(e) > MAX_ENEMY_HITS_TARGET && e.toughness > 1; guard++) e.toughness--;
  }
}

const ABILITY_ITEM_NAMES: Record<string, string> = {
  double_jump: "Feather Charm", dash: "Dash Boots", wall_jump: "Climbing Claws", glide: "Glider Cloak",
  ground_pound: "Anvil Ring", stomp: "Heavy Boots", sprint: "Swift Sandals", swim: "Tide Charm",
  shield_block: "Old Shield", magnet: "Lodestone", light: "Lantern",
};

function dropGate(lock: { from: string; to: string; gate: { kind: string; ref: string } }, regions: Region[], objects: WorldObject[], fix: (m: string) => void) {
  const r = regions.find((x) => x.id === lock.from);
  const c = r?.connections.find((x) => x.to === lock.to);
  if (c) delete c.gate;
  const ob = objects.find((x) => x.id === lock.to);
  if (ob) delete ob.gate;
  fix(`lock and key: ${lock.from} -> ${lock.to} could never open (${lock.gate.kind} "${lock.gate.ref}"); gate removed`);
}

/** Skeleton table, or one derived from the brief when the skeleton part that writes it failed. */
function orBrief(fromSkeleton: Rec[], fromBrief: Rec[], map: (x: Rec, i: number) => Rec): Rec[] {
  return fromSkeleton.length ? fromSkeleton : fromBrief.map(map);
}

function nonEmpty<T extends Record<string, unknown[]>>(tables: T): Partial<T> {
  return Object.fromEntries(Object.entries(tables).filter(([, v]) => v.length)) as Partial<T>;
}

function dedupeBy<T>(xs: T[], key: (x: T) => string): T[] {
  const seen = new Set<string>();
  return xs.filter((x) => (seen.has(key(x)) ? false : (seen.add(key(x)), true)));
}

/**
 * A region's entry banner: its name, plus at most one plain line about what
 * is there ("Cold Caves: the Frost Key is inside."). Models write only the
 * line; a line that already starts with the name is kept as is.
 */
export function regionBanner(name: string, line: string): string {
  const l = line.replace(/\s+/g, " ").trim();
  if (!l || l.toLowerCase() === name.toLowerCase()) return name;
  if (l.toLowerCase().startsWith(name.toLowerCase())) return clipBanner(name, l, 80);
  const full = `${name}: ${l}`;
  return full.length <= 80 ? full : name;
}

/**
 * #90: openStageText writes "Drive to <place>" for a drive stage the model left without a line, whatever the game
 * travels by. With the vehicles known, the verb becomes the game's own (VEHICLE_WORDS through gameVehicleWords):
 * a city of cars is unchanged.
 */
export function rideWords(quests: { stages: { text: string; objective: { type: string } }[] }[], spec: Parameters<typeof gameVehicleWords>[0]): void {
  const Go = gameVehicleWords(spec).Go;
  if (Go === "Drive") return;
  for (const q of quests) for (const st of q.stages) if (st.objective.type === "drive" && st.text.startsWith("Drive to ")) st.text = `${Go}${st.text.slice("Drive".length)}`;
}

function defaultStageText(o: { type: string; ref: string }, ctx: Ctx): string {
  const nm = (kind: "region" | "npc" | "item" | "boss" | "enemy" | "object" | "landmark") => ctx.t[kind].name(o.ref) || titleCase(o.ref);
  switch (o.type) {
    case "reach": return `Reach ${ctx.t.region.has(o.ref) ? nm("region") : nm("landmark")}`;
    case "talk": return `Talk to ${nm("npc")}`;
    case "collect": return `Find ${nm("item")}`;
    case "deliver": return `Deliver ${nm("item")}`;
    case "defeat": return `Defeat ${ctx.t.boss.has(o.ref) ? nm("boss") : nm("enemy")}`;
    case "activate": return `Use ${nm("object")}`;
    case "clear": return `Clear ${nm("region")}`;
    case "survive": return "Survive";
    default: {
      const open = openStageText(o as { type: string; ref: string; to: string; n: number }, (kind, id) => ctx.t[kind].name(id) || (id ? titleCase(id) : ""));
      return open || "Press on";
    }
  }
}

function normBeats(raw: Rec[], region: Region, ctx: Ctx, landmarkIds: string[]): Region["beats"] {
  const { t } = ctx;
  const out: Region["beats"] = [];
  for (const b of raw) {
    const beat = beatFor(ctx.view, b.beat);
    if (!beat) continue;
    let ref = "";
    switch (beat) {
      case "teach":
        ref = resolveRef("ability", b.ref, ctx);
        break;
      case "npc":
      case "shop":
        ref = t.npc.resolve(b.ref);
        if (beat === "npc" && !ref) continue;
        break;
      case "landmark":
        ref = t.landmark.resolve(b.ref, landmarkIds);
        if (!ref && b.ref) {
          ref = t.landmark.add(b.ref, titleCase(slug(b.ref)));
          landmarkIds.push(ref);
          region.landmarks.push({ id: ref, name: clip(titleCase(slug(b.ref)), 40), tags: clip(str(b.ref).replace(/_/g, " "), 120) });
        }
        if (!ref) continue;
        break;
      case "treasure":
      case "secret":
        ref = t.item.resolve(b.ref);
        break;
      case "key_door":
        ref = t.object.resolve(b.ref);
        break;
      case "miniboss":
        ref = t.enemy.resolve(b.ref);
        break;
      case "boss":
        ref = t.boss.resolve(b.ref);
        if (ref && !region.boss) region.boss = ref;
        break;
    }
    out.push({ beat: beat as Region["beats"][number]["beat"], ref });
  }
  if (!out.length) {
    const defaults: string[] =
      region.layout === "top_town" ? ["intro", "rest", "exit"]
      : region.layout === "top_open" ? ["intro", "rest"]
      : region.layout.endsWith("arena") ? ["intro", "waves"]
      : ctx.view === "side" ? ["intro", "platforming", "gauntlet", "rest", "hazards", "treasure", "exit"]
      : ["intro", "combat_room", "puzzle", "rest", "treasure", "combat_room", "exit"];
    for (const beat of defaults) out.push({ beat: beat as Region["beats"][number]["beat"], ref: "" });
    ctx.repairs.push(`region ${region.id}: no usable beats; used defaults for ${region.layout}`);
  }
  return out;
}

/** Keep structural beats; drop surplus generic ones from the end until within the limit. */
function trimBeats(beats: Region["beats"]): Region["beats"] {
  const keep = new Set(["intro", "boss", "key_door", "npc", "shop", "exit", "teach", "landmark", "waves"]);
  const out = [...beats];
  for (let i = out.length - 1; i >= 0 && out.length > MAX_BEATS; i--) {
    const b = out[i]!;
    if (!keep.has(b.beat) && !(b.beat === "treasure" && b.ref)) out.splice(i, 1);
  }
  return out.slice(0, MAX_BEATS);
}

function normPhases(raw: Rec[], ctx: Ctx, fallbackMinion: string): Boss["phases"] {
  const phases = raw
    .map((p) => {
      const attacks: BossAttack[] = [];
      for (const at of list(p.attacks).slice(0, 8)) {
        const pattern = vocab(BOSS_PATTERNS, at.pattern, "fan");
        if (!isIn(BOSS_PATTERNS, str(at.pattern))) continue;
        let minion = "";
        if (pattern === "summon" || pattern === "shield_phase") {
          minion = ctx.t.enemy.resolve(at.minion) || fallbackMinion;
          if (!minion) continue;
        }
        attacks.push({ pattern, power: tier(at.power), speed: tier(at.speed), element: elementFor(at.element), minion });
        if (attacks.length >= 6) break;
      }
      return { untilHpPct: num(p.untilHpPct, 0), attacks, bark: clip(p.bark, 120) };
    })
    .filter((p) => p.attacks.length)
    .slice(0, 4);
  if (!phases.length) return [];
  phases.sort((x, y) => y.untilHpPct - x.untilHpPct);
  const k = phases.length;
  let prev = 100;
  phases.forEach((p, i) => {
    if (i === k - 1) return void (p.untilHpPct = 0);
    // Leave room below for the remaining phases to stay strictly decreasing.
    const minV = k - 1 - i;
    let v = Math.round(p.untilHpPct > 0 && p.untilHpPct < 1 ? p.untilHpPct * 100 : p.untilHpPct);
    if (!(v < prev && v >= minV && v <= 99)) v = Math.round(100 - (100 / k) * (i + 1));
    if (!(v < prev && v >= minV)) v = Math.max(minV, Math.floor((prev * (k - 1 - i)) / (k - i)));
    p.untilHpPct = v;
    prev = v;
  });
  // A phase that repeats the previous one's patterns learns one new, telegraphed move, so every phase change is felt.
  const ESCALATE: BossAttack["pattern"][] = ["leap", "ring", "dash_combo", "rain", "spikes", "aimed_burst", "slam", "fan"];
  for (let i = 1; i < phases.length; i++) {
    const prev = new Set(phases[i - 1]!.attacks.map((x) => x.pattern));
    const cur = phases[i]!.attacks;
    if (cur.every((x) => prev.has(x.pattern)) && cur.length < 6) {
      const used = new Set(phases.flatMap((p) => p.attacks.map((x) => x.pattern)));
      const pattern = ESCALATE.find((x) => !used.has(x)) ?? ESCALATE.find((x) => !prev.has(x))!;
      cur.push({ pattern, power: Math.min(5, 2 + i), speed: Math.min(5, 2 + i), element: "none", minion: "" });
      ctx.repairs.push(`boss phase ${i + 1} repeated the previous phase; added ${pattern}`);
    }
  }
  // Every phase keeps at least one real attack (enrage alone cannot hurt anyone).
  for (const p of phases) if (p.attacks.every((x) => x.pattern === "enrage" || x.pattern === "shield_phase")) p.attacks.push({ pattern: "fan", power: 2, speed: 2, element: "none", minion: "" });
  return phases;
}

/** Choices on one page of a question with more than four (the fourth leads on to the next page). */
const PAGE_CHOICES = 3;
/** The choice that leads to the next page; "Someone else" when the page's choices name people of the cast. */
const MORE_PEOPLE = "Someone else";
const MORE_THINGS = "Something else";

/**
 * A question written with more than four choices is asked in pages of three and a fourth choice that leads on,
 * from the last page back to the first (the node keeps its line on every page). Nothing a model wrote as an
 * option is lost. Pages are "<node>_2", "<node>_3": for a node "accuse" these are the ids accusation.ts uses.
 */
function pageChoices(nodes: DialogueNode[], extra: Map<string, DialogueNode["choices"]>, ids: string[], ctx: Ctx, dialogue: string): void {
  for (const [nodeId, rest] of extra) {
    const first = nodes.find((n) => n.id === nodeId)!;
    const all = [...first.choices, ...rest];
    const names = ctx.t.npc.ids.map((x) => ctx.t.npc.name(x).toLowerCase()).filter(Boolean);
    const people = all.filter((c) => names.some((nm) => c.text.toLowerCase().includes(nm))).length * 2 > all.length;
    const pageId = (k: number) => (k === 0 ? nodeId : `${nodeId.slice(0, 36)}_${k + 1}`);
    const count = Math.ceil(all.length / PAGE_CHOICES);
    // Room for the pages (a conversation holds at most 40 nodes) and free ids, else the old cut stands, said aloud.
    if (nodes.length + count - 1 > 40 || Array.from({ length: count - 1 }, (_, k) => pageId(k + 1)).some((x) => ids.includes(x))) {
      first.choices = all.slice(0, 4);
      ctx.repairs.push(`dialogue ${dialogue}: node ${nodeId} had ${all.length} choices and no room for pages; ${all.length - 4} were cut`);
      continue;
    }
    for (let k = 0; k < count; k++) {
      const page = all.slice(k * PAGE_CHOICES, (k + 1) * PAGE_CHOICES);
      page.push({ text: people ? MORE_PEOPLE : MORE_THINGS, next: pageId((k + 1) % count), if: [], do: [] });
      if (k === 0) first.choices = page;
      else { nodes.push({ ...first, id: pageId(k), do: [], choices: page }); ids.push(pageId(k)); }
    }
    ctx.repairs.push(`dialogue ${dialogue}: node ${nodeId} had ${all.length} choices, more than a question can show; they are asked in ${count} pages`);
  }
}

function normDialogue(d: Rec, id: string, ctx: Ctx, winText: string, quests: Quest[], npcs: Npc[]): Dialogue | null {
  const rawNodes = list(d.nodes).slice(0, 40);
  const ids: string[] = [];
  const alias = new Map<string, string>();
  for (const nd of rawNodes) {
    const nid = uniqueSlug(slug(nd.id, `n${ids.length + 1}`), new Set([...ids, "end"]));
    ids.push(nid);
    if (!alias.has(str(nd.id))) alias.set(str(nd.id), nid);
    if (!alias.has(slug(nd.id, ""))) alias.set(slug(nd.id, ""), nid);
  }
  if (!ids.length) return null;
  const target = (x: unknown): string => {
    const s = str(x).trim();
    if (!s || slug(s, "") === "end") return "end";
    return alias.get(s) ?? alias.get(slug(s, "")) ?? "end";
  };
  const owner = ctx.t.npc.resolve(d.npc);
  const extra = new Map<string, DialogueNode["choices"]>();
  const nodes: DialogueNode[] = rawNodes.map((nd, i) => {
    const whoRaw = str(nd.who).toLowerCase();
    const who = whoRaw === "player" || whoRaw === "narrator" ? whoRaw : ctx.t.npc.resolve(nd.who) || owner || "narrator";
    const choices = list(nd.choices)
      .map((c) => ({ text: clip(c.text, 80, { clause: true }), next: target(c.next), if: normConds(c.if, ctx), do: normActions(c.do, ctx, 6, { winText }) }))
      .filter((c) => c.text);
    // A node holds at most four choices. Further ones are never cut (#272: the cut took the culprit out of a
    // six-name accusation): they are asked on following pages, below.
    if (choices.length > 4) extra.set(ids[i]!, choices.splice(3));
    // Choices hidden by conditions must leave at least one always-available option.
    if (choices.length && choices.every((c) => c.if.length)) choices[0]!.if = [];
    return {
      id: ids[i]!, who, text: clip(nd.text || "...", 280), emote: (EMOTES as readonly string[]).includes(str(nd.emote)) ? (nd.emote as DialogueNode["emote"]) : "neutral",
      next: choices.length ? "end" : target(nd.next === ids[i] ? "end" : nd.next), choices, do: normActions(nd.do, ctx, 6, { winText }),
    };
  });
  pageChoices(nodes, extra, ids, ctx, id);
  for (const nd of nodes) for (const c of nd.choices) if (c.do.length === 0 && c.next === nd.id) c.next = "end";
  const starts = list(d.starts)
    .map((s) => ({ node: alias.get(str(s.node)) ?? alias.get(slug(s.node, "")) ?? "", if: normConds(s.if, ctx) }))
    .filter((s) => s.node);
  // Entries are tried in order and the first whose conditions hold wins: conditional entries go first (in
  // their written order) and one unconditional entry last. Written the other way round, an unconditional
  // "thank you" line listed first would play every time and the conditional ones never.
  const open = starts.find((s) => !s.if.length);
  const written = starts.filter((s) => s.if.length);
  const fit = fittingOpenings(written.filter((s) => !followStart(s)), nodes, quests, OPEN_CAPS.starts);
  const kept = [...written.filter((s) => fit.includes(s) || followStart(s)), { node: open?.node ?? ids[0]!, if: [] as ReturnType<typeof normConds> }];
  if (open && starts.indexOf(open) < starts.length - 1 && starts.some((s, i) => i > starts.indexOf(open) && s.if.length)) ctx.repairs.push(`dialogue ${id}: conditional starts moved ahead of the unconditional one`);
  // A first-meeting node nothing starts at: open with it until the player has heard it once.
  const reach = new Set(kept.map((s) => s.node));
  for (const q = [...reach]; q.length; ) {
    const n = nodes.find((x) => x.id === q.shift());
    for (const nx of [n?.next, ...(n?.choices.map((c) => c.next) ?? [])]) if (nx && nx !== "end" && !reach.has(nx)) (reach.add(nx), q.push(nx));
  }
  if (!reach.has(nodes[0]!.id)) {
    const flag = slug(`met_${id}`);
    kept.splice(kept.length - 1, 0, { node: nodes[0]!.id, if: [{ test: "flag", ref: flag, op: "not", n: 0 }] });
    nodes[0]!.do.push({ do: "set_flag", ref: flag, n: 0, at: "", text: "" });
    ctx.flagsSet.add(flag);
    ctx.repairs.push(`dialogue ${id}: first-meeting node ${nodes[0]!.id} was unreachable; it now opens the first conversation`);
  }
  const unheard = [...new Set(written.map((s) => s.node))].filter((n) => !reach.has(n) && !kept.some((s) => s.node === n)).length;
  const lost = unheard + Math.max(0, list(d.nodes).length - rawNodes.length);
  if (lost) ctx.repairs.push(openingsLine(npcs.find((n) => n.id === owner)?.name ?? "A character", lost));
  return { id, starts: kept, nodes };
}

function normCheck(c: Rec, ctx: Ctx, bosses: Boss[]): Omit<ChecklistItem, "id"> | null {
  const check = (CHECK_KINDS as readonly string[]).includes(str(c.check)) ? (c.check as ChecklistItem["check"]) : "manual";
  const text = clip(c.text, 160);
  if (!text) return null;
  let ref = "";
  let n = Math.max(0, Math.round(num(c.n, 0)));
  const manual = () => ({ text, check: "manual" as const, ref: "", n: 0 });
  switch (check) {
    case "has_ability":
      ref = resolveRef("ability", c.ref, ctx);
      if (!ref) return manual();
      break;
    case "boss_min_phases":
      ref = bosses.find((b) => b.id === ctx.t.boss.resolve(c.ref))?.id || bosses[bosses.length - 1]?.id || "";
      if (!ref) return manual();
      n = clamp(n || 2, 1, 4);
      break;
    case "has_objective":
      ref = vocab(OBJECTIVES, c.ref, "talk");
      n = Math.max(1, n);
      break;
    case "uses_archetype":
      ref = vocab(ENEMY_ARCHETYPES, c.ref, "chaser");
      if (ref !== slug(c.ref, "")) return manual();
      break;
    case "uses_layout":
      ref = layoutFor(ctx.view, c.ref, "");
      if (!ref || !isIn(LAYOUTS, ref, ctx.view)) return manual();
      break;
    case "uses_weapon_kind":
      ref = vocab(WEAPON_KINDS, c.ref, "melee_swing");
      if (ref !== slug(c.ref, "")) return manual();
      break;
    case "has_item_kind":
      ref = vocab(ITEM_KINDS, c.ref, "key");
      if (ref !== slug(c.ref, "")) return manual();
      break;
    case "min_regions":
    case "min_enemies":
    case "min_npcs":
    case "min_quests":
    case "min_dialogue_nodes":
      n = Math.max(1, n);
      break;
    case MAKE_CHECK:
    case "text_per_item":
    case ANIMAL_CHECK:
    case "fact_per_region":
      ref = str(c.ref);
      break;
    default:
      break;
  }
  return { text, check, ref, n };
}

function normLook(x: Rec, axes: Axes): Look {
  const d = defaultLook(`${axes.tone} ${axes.mood}`, axes.genre, axes.implies);
  const m = o(x.music);
  return {
    treatment: vocab(TREATMENTS, x.treatment, d.treatment),
    uiTheme: vocab(UI_THEMES, x.uiTheme, d.uiTheme),
    sfxKit: vocab(SFX_KITS, x.sfxKit, d.sfxKit),
    health: x.health === "bar" || x.health === "hearts" ? x.health : d.health,
    music: {
      title: vocab(MUSIC_MOODS, m.title, d.music.title),
      explore: vocab(MUSIC_MOODS, m.explore, d.music.explore),
      combat: vocab(MUSIC_MOODS, m.combat, d.music.combat),
      boss: vocab(MUSIC_MOODS, m.boss, d.music.boss),
    },
  };
}

// Re-exported for tests.
export { hash as _hash, ABILITIES as _ABILITIES, BEATS as _BEATS, ELEMENTS as _ELEMENTS };
