/**
 * Dev-page mocks: a believable SimState per scenario, a tiny fake sim that
 * answers UI commands (so menus can be driven end to end), and resolved
 * assets that point at the spike art in /library/_spike.
 */
import {
  Button, Flag, type EntityView, type GameSpec, type InputFrame, type QuestView, type ResolvedAssets, type SimEvent, type SimState, type UiCommand,
} from "@gen/spec";
import type { HudStore } from "../src/contracts";

export const SCENARIOS = [
  "title", "intro", "playing", "boss", "busy", "dialogue", "choices", "shop", "levelup", "dead", "won", "lost", "pause", "transition",
  // Guidance: a blocked step with an edge arrow, an on-screen marker, the opening briefing, the help panel,
  // objective cards, an objective that changes during a conversation, and hints with control tokens.
  "guide", "marker", "briefing", "help", "objective", "dlgquest", "hints",
] as const;
export type Scenario = (typeof SCENARIOS)[number];

/* ------------------------------------------------------------------ assets */

const SPIKE = "../../../library/_spike";

function asset(id: string, file: string, w: number, h: number, frame: { x: number; y: number; w: number; h: number }) {
  return {
    id, kind: "item" as const, name: id, tags: [], desc: "", biomes: [], file, w, h,
    frames: { idle: [{ ...frame, px: frame.w / 2, py: frame.h }] }, tiles: 1, facing: "none" as const,
    hue: 0, hueShare: 0, colors: [], roles: [], source: { model: "", sheet: "", batch: "" },
  };
}

const ICON = (i: number) => ({ x: (i % 4) * 256 + 14, y: Math.floor(i / 4) * 256 + 14, w: 228, h: 228 });
const ICONS: Record<string, number> = {
  glim: 0, heart_bun: 1, ember_shard: 2, beacon_key: 3, cellar_key: 3, wax_key: 3, warm_tea: 4, heart_berry: 11,
  flare_kit: 9, ember_boots: 12, letter_fen: 10, letter_sedge: 10, letter_miller: 10, last_letter: 10,
};

export function mockAssets(spec: GameSpec, withCard: boolean): ResolvedAssets {
  const assets: ResolvedAssets["assets"] = {};
  const slots: ResolvedAssets["slots"] = {};
  for (const [item, i] of Object.entries(ICONS)) {
    assets[`icon_${item}`] = asset(`icon_${item}`, "icons_sheet.webp", 1024, 1024, ICON(i));
    slots[`item:${item}`] = { asset: `icon_${item}` };
  }
  assets.w_sword = asset("w_sword", "icons_sheet.webp", 1024, 1024, ICON(6));
  slots["weapon:watch_blade"] = { asset: "w_sword" };
  assets.fox = { ...asset("fox", "hero_single.webp", 1024, 1024, { x: 70, y: 18, w: 720, h: 990 }), facing: "right" as const };
  assets.knight = asset("knight", "pose_sheet.webp", 1536, 1024, { x: 60, y: 20, w: 400, h: 470 });
  if (spec.meta.view === "side") {
    slots["npc:old_tamsin"] = { asset: "fox" };
    slots.player = { asset: "knight" };
  } else {
    slots["npc:baker_fen"] = { asset: "fox", hue: 150 };
    slots.player = { asset: "fox" };
  }
  if (withCard) {
    assets.card = asset("card", "tex_floor.webp", 1024, 1024, { x: 0, y: 0, w: 1024, h: 1024 });
    slots.titlecard = { asset: "card" };
  }
  return { base: SPIKE, slots, assets };
}

/* ------------------------------------------------------------------- state */

export function entity(partial: Partial<EntityView>): EntityView {
  return {
    id: 1, kind: "npc", ref: "", x: 0, y: 0, z: 0, vx: 0, vy: 0, w: 1, h: 1, facing: 1, dir: 0, anim: "idle", animT: 0,
    hp: 1, maxHp: 1, flags: 0, hurtT: 999, scale: 1, telegraphs: [], variant: "", light: 0, ...partial,
  };
}

/** What the engine would write for each fixture quest stage (the sim fills these for real games). */
const INSTRUCTIONS: Record<string, string[]> = {
  wake_the_flame: [
    "Climb the Frozen Stair from the east end of the Pinewood.",
    "Find the Beacon Key on the Frozen Stair.",
    "Defeat the Rime Warden at Beacon Summit.",
    "Light the Beacon at the top of Beacon Summit.",
  ],
  old_flames: ["Collect 5 Ember Shards in the Pinewood"],
  the_route: [
    "Talk to Postmaster Ode at the post office in Lowmarsh Village.",
    "Bring Fen's letter to Fen at the bakery in Lowmarsh Village.",
    "Bring Sedge's letter to Sedge on the Marsh Road.",
    "Go down into the Mill Cellars beneath the old mill.",
    "Bring the unaddressed letter to the Miller in the Mill Cellars.",
    "Defeat the Unread in the Mill Cellars.",
  ],
};

/** Where the player stands in the mock world; main.tsx projects around this point. */
export const PLAYER_AT = { x: 20, y: 10 };

/** Mock world points that land on props drawn by Scene.tsx (see main.tsx's projection). */
export const SPOTS = {
  side: { chest: { x: 24, y: 10 }, far: { x: 47, y: 4 } },
  top: { fen: { x: 12.1, y: 6.7 }, far: { x: 31, y: 24 } },
};

function questViews(spec: GameSpec, progress: Record<string, { stage: number; progress?: number }>): QuestView[] {
  return spec.quests.map((q) => {
    const p = progress[q.id];
    const stage = Math.min(p?.stage ?? 0, q.stages.length - 1);
    const st = q.stages[stage]!;
    const n = p?.progress ?? 0;
    const base = INSTRUCTIONS[q.id]?.[stage] ?? st.text;
    return {
      id: q.id, title: q.title, state: p ? "active" : q.auto ? "active" : "inactive", stage,
      text: st.text, progress: n, goal: st.objective.n, main: q.main,
      instruction: st.objective.n > 1 ? base + " (" + n + " of " + st.objective.n + ")." : base,
      target: null,
    };
  });
}

const GOALS: Record<string, string> = {
  side: "Climb to Beacon Summit, defeat the Rime Warden and relight the beacon before the frost takes the valley.",
  top: "Deliver every letter on the Lantern Route, then find out what waits beneath the old mill.",
};

/** Extra upgrades so the side fixture has a real draft to show. */
export function withDevUpgrades(spec: GameSpec): GameSpec {
  return {
    ...spec,
    upgrades: [
      ...spec.upgrades,
      { id: "sharp_edge", name: "Whetted Edge", desc: "Your blade bites deeper. All damage up.", stat: "damage", amount: 15, maxStacks: 5 },
      { id: "swift_step", name: "Swift Step", desc: "Run a little faster everywhere.", stat: "move_speed", amount: 10, maxStacks: 3 },
      { id: "ember_ward", name: "Ember Ward", desc: "A warm glow turns aside some of every blow.", stat: "armor", amount: 10, maxStacks: 4 },
    ],
  };
}

export function baseState(spec: GameSpec): SimState {
  const side = spec.meta.view === "side";
  const quests = side
    ? questViews(spec, { wake_the_flame: { stage: 2 }, old_flames: { stage: 0, progress: 2 } })
    : [
      ...questViews(spec, { the_route: { stage: 1 } }),
      {
        id: "lost_pages", title: "Lost Pages", state: "active" as const, stage: 0, text: "Return the lost pages", progress: 1, goal: 3, main: false,
        instruction: "Bring 3 Lost Pages to Pell in the Drowned Stacks (1 of 3).", target: null,
      },
    ];
  const main = quests.find((q) => q.main)!;
  const area = spec.start;
  main.target = side
    ? { area, x: SPOTS.side.far.x, y: SPOTS.side.far.y, label: "the way to Beacon Summit" }
    : { area, x: SPOTS.top.fen.x, y: SPOTS.top.fen.y, entity: 7, label: "Fen" };
  return {
    tick: 60 * 312,
    mode: "playing",
    areaId: spec.start,
    roomId: "",
    entities: [entity({ id: 1, kind: "player", ref: "player", x: PLAYER_AT.x, y: PLAYER_AT.y, h: side ? 1.5 : 1 })],
    player: {
      entity: 1,
      hp: 70,
      maxHp: 100,
      abilities: side ? ["wall_jump", "dash"] : ["dash", "light"],
      inventory: side ? { warm_tea: 2, ember_shard: 2 } : { glim: 37, letter_fen: 1, heart_bun: 1 },
      weapons: { primary: spec.player.primary, secondary: spec.player.secondary, special: spec.player.special },
      cooldowns: { attack: 1, secondary: 0.62, special: 1, dash: 0.35 },
      level: 4,
      xp: 64,
      xpNext: 100,
      upgrades: {},
      quickItem: side ? "warm_tea" : "heart_bun",
    },
    quests,
    dialogue: null,
    draft: [],
    shop: null,
    boss: null,
    camera: { x: 0, y: 0, bounds: null },
    flags: {},
    vars: {},
    wave: null,
    lighting: "day",
    weather: "none",
    music: "explore",
    timeScale: 1,
    stats: { ticks: 60 * 754, deaths: 3, kills: 87, damageDealt: 4321, damageTaken: 655, itemsCollected: 24, secretsFound: 2 },
    timeLeft: -1,
    guide: { instruction: main.instruction, reason: "", target: main.target },
  };
}

export interface ScenarioSetup {
  spec: GameSpec;
  state: SimState;
  events: SimEvent[];
  paused: boolean;
}

export function scenario(specIn: GameSpec, name: Scenario): ScenarioSetup {
  let spec = withDevUpgrades(specIn);
  const side = spec.meta.view === "side";
  if (!spec.text.goal) spec = { ...spec, text: { ...spec.text, goal: GOALS[spec.meta.view] ?? "" } };
  const s = baseState(spec);
  const npcEntity = () => entity({
    id: 7, kind: "npc", ref: side ? "old_tamsin" : "baker_fen", flags: Flag.Interactable,
    x: side ? PLAYER_AT.x + 1.2 : SPOTS.top.fen.x, y: side ? PLAYER_AT.y : SPOTS.top.fen.y,
  });
  /** The blocked step: the main stage needs a place behind a gate, so the guide sends the player for the key. */
  const detour = () => {
    const far = side ? SPOTS.side.far : SPOTS.top.far;
    s.guide = side
      ? {
        instruction: "Open the chest on the Frozen Stair to get the Beacon Key.",
        reason: "The Summit Gate to Beacon Summit needs the Beacon Key.",
        target: { area: spec.start, x: far.x, y: far.y, label: "the way to the Frozen Stair" },
      }
      : {
        instruction: "Open the chest on the Marsh Road to get the Cellar Key.",
        reason: "The Mill Cellar Door needs the Cellar Key.",
        target: { area: spec.start, x: far.x, y: far.y, label: "the way to the Marsh Road" },
      };
    if (!side) {
      const main = s.quests.find((q) => q.main)!;
      main.stage = 3;
      main.text = "Find who the unaddressed letter is for";
      main.instruction = INSTRUCTIONS.the_route![3]!;
    }
  };
  const events: SimEvent[] = [];
  let paused = false;
  switch (name) {
    case "title":
    case "intro":
      s.mode = name;
      break;
    case "playing":
      s.entities.push(npcEntity());
      events.push(
        { t: "hint", about: "dash", text: side ? "The Ember Boots let you dash through the air." : "Dodge through danger. You cannot be hurt mid-roll." },
        { t: "pickup", item: side ? "heart_berry" : "heart_bun", n: 1, x: 0, y: 0 },
        { t: "toast", text: "The wind picks up." },
      );
      break;
    case "boss":
      s.boss = side
        ? { ref: "rime_warden", name: "The Rime Warden", title: "Keeper of the Long Night", hp: 610, maxHp: 1000, phase: 1, phases: 2 }
        : { ref: "the_unread", name: "The Unread", title: "Every Letter Never Opened", hp: 830, maxHp: 1200, phase: 0, phases: 3 };
      s.player.hp = 18;
      s.music = "boss";
      events.push({ t: "boss", ref: s.boss.ref, state: "phase", phase: s.boss.phase, bark: side ? "Then freeze with it!" : "Return... to sender..." });
      break;
    case "busy":
      spec = { ...spec, progression: { ...spec.progression, xp: true }, look: { ...spec.look, health: "bar" } };
      s.wave = { n: 3, of: 10, remaining: 7, nextIn: 0 };
      s.timeLeft = 24;
      s.player.hp = 46;
      s.boss = side
        ? { ref: "rime_warden", name: "The Rime Warden", title: "Keeper of the Long Night", hp: 900, maxHp: 1000, phase: 0, phases: 2 }
        : null;
      s.entities.push(entity({ id: 9, kind: "object", ref: "chest", flags: Flag.Interactable }));
      events.push(
        { t: "wave", n: 3, of: 10, state: "start" },
        { t: "banner", text: "Something waits in the cold.", sub: "" },
        { t: "quest", quest: spec.quests[spec.quests.length - 1]!.id, state: "started", text: "" },
        { t: "toast", text: "Another lamp in Lowmarsh goes dark." },
        { t: "toast", text: "Checkpoint reached" },
        { t: "checkpoint", x: 0, y: 0 },
        { t: "checkpoint", x: 0, y: 0 },
        { t: "pickup", item: side ? "heart_berry" : "heart_bun", n: 1, x: 0, y: 0 },
        { t: "pickup", item: side ? "heart_berry" : "heart_bun", n: 2, x: 0, y: 0 },
        { t: "pickup", item: side ? "beacon_key" : "cellar_key", n: 1, x: 0, y: 0 },
        { t: "upgrade", id: "sharp_edge" },
        { t: "hint", about: "attack", text: "Strike three times in a row for a finishing blow." },
        { t: "hint", about: "jump", text: "This one waits in the queue." },
      );
      break;
    case "dialogue":
    case "choices": {
      s.mode = "dialogue";
      const d = side
        ? spec.dialogues.find((x) => x.id === "tamsin_talk")!
        : spec.dialogues.find((x) => x.id === (name === "choices" ? "miller_talk" : "fen_talk"))!;
      const nodeId = name === "choices" ? "ask" : d.starts[d.starts.length - 1]!.node;
      s.dialogue = dialogueView(spec, d.id, nodeId, {});
      break;
    }
    case "shop": {
      const top = spec.meta.view === "top";
      s.mode = "shop";
      const npc = top ? spec.npcs.find((n) => n.shop.length)! : spec.npcs[0]!;
      const items = top ? npc.shop : [{ item: "warm_tea", price: 15 }, { item: "heart_berry", price: 5 }, { item: "beacon_key", price: 99 }];
      const cur = spec.progression.currency || "ember_shard";
      if (!spec.progression.currency) spec = { ...spec, progression: { ...spec.progression, currency: cur } };
      s.player.inventory[cur] = 12;
      s.shop = { npc: npc.id, items: items.map((x) => ({ item: x.item, price: x.price, affordable: x.price <= 12 })) };
      break;
    }
    case "levelup":
      spec = { ...spec, progression: { ...spec.progression, xp: true } };
      s.mode = "levelup";
      s.player.level = 5;
      s.draft = ["sharp_edge", "swift_step", "ember_ward"];
      s.player.upgrades = { sharp_edge: 2, ember_ward: 0 };
      break;
    case "dead":
      s.mode = "dead";
      s.player.hp = 0;
      break;
    case "won":
    case "lost":
      s.mode = name;
      events.push({ t: "end", result: name, text: name === "won" ? spec.win.text : spec.lose.text });
      break;
    case "pause":
      paused = true;
      break;
    case "transition":
      s.mode = "transition";
      break;
    case "guide":
    case "help":
      detour();
      break;
    case "marker": {
      const spot = side ? SPOTS.side.chest : SPOTS.top.fen;
      if (side) {
        s.guide = {
          instruction: "Open the chest by the old pines to get the Beacon Key.", reason: "The Summit Gate to Beacon Summit needs the Beacon Key.",
          target: { area: spec.start, x: spot.x, y: spot.y, label: "the chest" },
        };
      } else {
        s.entities.push(entity({ id: 7, kind: "npc", ref: "baker_fen", x: spot.x, y: spot.y }));
      }
      break;
    }
    case "briefing":
      // No intro lines: the intro screen starts play at once, as a fresh game does.
      s.mode = "intro";
      spec = { ...spec, text: { ...spec.text, intro: [] } };
      break;
    case "objective": {
      const main = s.quests.find((q) => q.main)!;
      const other = s.quests.find((q) => !q.main && q.state === "active")!;
      events.push(
        { t: "quest", quest: other.id, state: "done", text: side ? "You gathered 5 Ember Shards for Old Tamsin." : "You returned all 3 Lost Pages to Pell." },
        { t: "quest", quest: main.id, state: "advanced", text: main.instruction },
      );
      break;
    }
    case "dlgquest": {
      s.mode = "dialogue";
      const d = side ? spec.dialogues.find((x) => x.id === "tamsin_talk")! : spec.dialogues.find((x) => x.id === "fen_talk")!;
      s.dialogue = dialogueView(spec, d.id, d.starts[d.starts.length - 1]!.node, {});
      const main = s.quests.find((q) => q.main)!;
      events.push({ t: "quest", quest: main.id, state: "advanced", text: main.instruction });
      break;
    }
    case "hints":
      s.entities.push(npcEntity());
      events.push({
        t: "hint", about: side ? "jump" : "interact",
        text: side
          ? "Press {jump} to leap the gap, then {dash} in mid-air to cross it. {Climb} the vines with {move}."
          : "Press {interact} to hand Fen the letter. Swing at anything that rustles with {attack}.",
      });
      break;
  }
  return { spec, state: s, events, paused };
}

/* ---------------------------------------------------------------- dialogue */

export function dialogueView(spec: GameSpec, dialogueId: string, nodeId: string, flags: Record<string, boolean>): SimState["dialogue"] {
  const d = spec.dialogues.find((x) => x.id === dialogueId);
  const n = d?.nodes.find((x) => x.id === nodeId);
  if (!d || !n) return null;
  const npc = spec.npcs.find((x) => x.id === n.who);
  return {
    id: d.id,
    who: n.who,
    name: n.who === "narrator" ? "" : n.who === "player" ? spec.player.name : npc?.name ?? n.who,
    text: n.text,
    emote: n.emote,
    choices: n.choices.map((c) => ({
      text: c.text,
      enabled: c.if.every((cond) => cond.test !== "flag" || (cond.op === "not" ? !flags[cond.ref] : !!flags[cond.ref])),
    })),
  };
}

/* ---------------------------------------------------------------- fake sim */

/** Just enough game to click through every screen. Not a simulation. */
export class MockSim {
  state: SimState;
  private pending: SimEvent[];
  private fns = new Set<() => void>();
  private node = "";
  private prevButtons = 0;
  private dirty = true;
  /** Every UI command received, for tests. */
  readonly log: unknown[] = [];
  /** Last frame read, for tests. */
  lastFrame: InputFrame | null = null;
  readonly store: HudStore;

  /**
   * `extra` answers commands and presses this mock does not know (the open-world mocks):
   * return true when it handled the frame's command or button press.
   */
  constructor(readonly spec: GameSpec, setup: ScenarioSetup, private extra?: (sim: MockSim, ui: UiCommand | undefined, pressed: number) => boolean) {
    this.state = setup.state;
    this.pending = [...setup.events];
    if (setup.state.dialogue) {
      const d = spec.dialogues.find((x) => x.id === setup.state.dialogue!.id)!;
      this.node = d.nodes.find((n) => n.text === setup.state.dialogue!.text)?.id ?? "";
    }
    this.store = {
      getState: () => this.state,
      drainEvents: () => {
        const e = this.pending;
        this.pending = [];
        return e;
      },
      subscribe: (fn) => {
        this.fns.add(fn);
        return () => this.fns.delete(fn);
      },
    };
  }

  /** Replace parts of the state (open-world mocks). */
  patch(patch: Partial<SimState>): void {
    this.set(patch);
  }

  private set(patch: Partial<SimState>): void {
    this.state = { ...this.state, ...patch };
    this.dirty = true;
  }

  emit(...e: SimEvent[]): void {
    this.pending.push(...e);
    this.publish();
  }

  publish(): void {
    this.dirty = false;
    for (const fn of [...this.fns]) fn();
  }

  private openDialogue(id: string): void {
    const d = this.spec.dialogues.find((x) => x.id === id);
    if (!d) return;
    const start = d.starts.find((st) => st.if.every((c) => c.test !== "flag" || !!this.state.flags[c.ref])) ?? d.starts[d.starts.length - 1]!;
    this.node = start.node;
    this.set({ mode: "dialogue", dialogue: dialogueView(this.spec, id, start.node, this.state.flags) });
  }

  private goto(next: string): void {
    const id = this.state.dialogue?.id ?? "";
    if (!next || next === "end") {
      this.set({ mode: "playing", dialogue: null });
      return;
    }
    this.node = next;
    this.set({ dialogue: dialogueView(this.spec, id, next, this.state.flags) });
  }

  step(f: InputFrame): void {
    this.lastFrame = f;
    const s = this.state;
    this.set({ tick: s.tick + 1, stats: { ...s.stats, ticks: s.stats.ticks + 1 } });
    this.dirty = false;
    if (f.ui) {
      this.log.push(f.ui);
      const ui = f.ui;
      const d = s.dialogue ? this.spec.dialogues.find((x) => x.id === s.dialogue!.id) : undefined;
      const node = d?.nodes.find((n) => n.id === this.node);
      switch (ui.type) {
        case "start": {
          const mode = s.mode === "title" && this.spec.text.intro.length ? "intro" : "playing";
          this.set({ mode });
          // A fresh game opens its main quest as play begins.
          const main = s.quests.find((q) => q.main);
          if (mode === "playing" && main) this.emit({ t: "quest", quest: main.id, state: "started", text: main.instruction });
          break;
        }
        case "dialogue_advance":
          if (node) this.goto(node.next);
          break;
        case "dialogue_choice": {
          const c = node?.choices[ui.index];
          if (c) {
            const flags = { ...s.flags };
            for (const a of c.do) if (a.do === "set_flag") flags[a.ref] = true;
            this.set({ flags });
            this.goto(c.next);
          }
          break;
        }
        case "pick_upgrade": {
          const id = s.draft[ui.index];
          if (id) this.emit({ t: "upgrade", id });
          this.set({ mode: "playing", draft: [], player: { ...s.player, upgrades: { ...s.player.upgrades, [id ?? ""]: (s.player.upgrades[id ?? ""] ?? 0) + 1 } } });
          break;
        }
        case "shop_buy": {
          const cur = this.spec.progression.currency || "ember_shard";
          const row = s.shop?.items.find((x) => x.item === ui.item);
          if (row && s.shop) {
            const wallet = (s.player.inventory[cur] ?? 0) - row.price;
            const inventory = { ...s.player.inventory, [cur]: wallet, [ui.item]: (s.player.inventory[ui.item] ?? 0) + 1 };
            this.set({
              player: { ...s.player, inventory },
              shop: { ...s.shop, items: s.shop.items.map((x) => ({ ...x, affordable: x.price <= wallet })) },
            });
          }
          break;
        }
        case "close":
          this.set({ mode: "playing", shop: null });
          break;
        case "respawn":
          this.set({ mode: "playing", player: { ...s.player, hp: s.player.maxHp } });
          this.emit({ t: "respawn", x: 0, y: 0 });
          break;
        default:
          this.extra?.(this, ui, 0);
          break;
      }
    }
    // Interact with the flagged entity: open its dialogue.
    const pressed = f.buttons & ~this.prevButtons;
    this.prevButtons = f.buttons;
    if (pressed && this.extra?.(this, undefined, pressed)) {
      this.publish();
      return;
    }
    if (s.mode === "playing" && pressed & Button.Interact) {
      const e = s.entities.find((x) => x.flags & Flag.Interactable);
      const npc = e && this.spec.npcs.find((n) => n.id === e.ref);
      if (npc?.dialogue) this.openDialogue(npc.dialogue);
    }
    if (s.mode === "playing" && pressed & Button.Attack) {
      this.emit({ t: "player_hurt", dmg: 10, x: 0, y: 0 });
      const hp = Math.max(0, this.state.player.hp - 10);
      this.set({ player: { ...this.state.player, hp }, mode: hp <= 0 ? "dead" : this.state.mode });
    }
    if (this.dirty || s.tick % 6 === 0) this.publish();
  }
}
