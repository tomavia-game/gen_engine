/**
 * Mode handling outside "playing": title, intro, dialogue, level-up, shop,
 * area transitions, death and respawn, and the end screens. Runs before the
 * world tick each step and consumes UI commands.
 */
import { Button, DT, SIDE, TICK_HZ, TOP, districtAt } from "@gen/spec";
import type { Entity } from "./entity";
import { setAnim, Team } from "./entity";
import type { Game } from "./game";
import { loadArea } from "./area";
import { resetBoss } from "./boss/machine";
import { talkSpace } from "./player/space";
import { advanceDialogue, chooseDialogue } from "./logic/dialogue";
import { buyItem, closeShop } from "./logic/shop";
import { openDraft, pickUpgrade } from "./logic/progression";
import { unsealAll } from "./rooms";
import type { HitOpts } from "./combat/damage";
import { deathCard } from "./guide/death";

const ANY = Button.Jump | Button.Attack | Button.Interact;
const TRANSITION = 0.5;

function anyPress(g: Game): boolean {
  return (g.input.buttons & ~g.d.prevButtons & ANY) !== 0;
}

/** The press that changed modes must not also act in the world this tick. */
function consumePresses(g: Game): void {
  g.d.prevButtons |= g.input.buttons;
}

export function handleModes(g: Game): void {
  const s = g.d.state;
  const ui = g.input.ui;
  const d = g.d;
  switch (s.mode) {
    case "title":
      if (ui?.type === "start" || anyPress(g)) {
        consumePresses(g);
        if (g.spec.text.intro.length) {
          s.mode = "intro";
          d.introLine = 0;
          showIntro(g);
        } else g.beginPlay();
      }
      break;
    case "intro":
      if (ui?.type === "start" || ui?.type === "close") {
        consumePresses(g);
        g.beginPlay();
      } else if (ui?.type === "dialogue_advance" || anyPress(g)) {
        consumePresses(g);
        d.introLine++;
        if (d.introLine >= g.spec.text.intro.length) g.beginPlay();
        else showIntro(g);
      }
      break;
    case "dialogue":
      talkSpace(g);
      if (ui?.type === "dialogue_choice") {
        consumePresses(g);
        chooseDialogue(g, ui.index);
      } else if (ui?.type === "dialogue_advance" || ui?.type === "close" || anyPress(g)) {
        consumePresses(g);
        advanceDialogue(g);
      }
      break;
    case "levelup":
      if (ui?.type === "pick_upgrade") {
        consumePresses(g);
        pickUpgrade(g, ui.index);
      }
      break;
    case "shop":
      if (ui?.type === "shop_buy") buyItem(g, ui.item);
      else if (ui?.type === "close") {
        consumePresses(g);
        closeShop(g);
      }
      break;
    case "transition": {
      const t = d.transition;
      if (!t) {
        s.mode = "playing";
        break;
      }
      const before = t.t;
      t.t -= DT;
      if (before > TRANSITION / 2 && t.t <= TRANSITION / 2) arrive(g, t.area, t.anchor);
      if (t.t <= 0) {
        d.transition = null;
        s.mode = "playing";
      }
      break;
    }
    case "dead":
      d.deadT += DT;
      if (g.spec.lose.death === "permadeath") {
        if (d.deadT >= 1.5) endGame(g, "lost", s.deathText || g.spec.lose.text);
      } else if (ui?.type === "respawn" || (d.deadT >= 1 && anyPress(g))) {
        consumePresses(g);
        respawn(g);
      }
      break;
    default:
      break;
  }
}

function showIntro(g: Game): void {
  const s = g.d.state;
  const text = g.spec.text.intro[g.d.introLine] ?? "";
  s.dialogue = { id: "intro", who: "narrator", name: "", text, emote: "neutral", choices: [] };
  g.emit({ t: "dialogue", state: g.d.introLine === 0 ? "open" : "node", id: "intro" });
}

/* -------------------------------------------------------------- areas */

export function requestTransition(g: Game, area: string, anchor: string, pos?: { x: number; y: number }): void {
  if (!g.world.areas[area]) {
    g.warnOnce(`area:${area}`, `transition to unknown area "${area}" ignored`);
    return;
  }
  const s = g.d.state;
  if (s.mode !== "playing" && s.mode !== "dialogue") return;
  if (s.mode === "dialogue") {
    s.dialogue = null;
    g.d.dialogue = null;
  }
  s.mode = "transition";
  g.d.transition = { area, anchor, t: TRANSITION, x: pos?.x ?? NaN, y: pos?.y ?? NaN };
}

function arrive(g: Game, areaId: string, anchor: string): void {
  const from = g.area.id;
  const fromRegion = g.area.regionId;
  const t = g.d.transition!;
  const area = g.world.areas[areaId]!;
  // World convention: arrival points are "from:<region>"; "exit:<region>" is the older name.
  const a = area.anchors[anchor] ?? area.anchors[`from:${fromRegion}`] ?? area.anchors[`exit:${fromRegion}`] ?? undefined;
  const pos = !Number.isNaN(t.x) ? { x: t.x, y: t.y } : a ?? null;
  loadArea(g, areaId, anchor, pos);
  g.d.exitGuard = true;
  const p = g.player;
  // #28: a fall sends the player back to where they came into this area (or a campfire touched
  // since), not to a campfire areas back. A boss arena keeps the checkpoint outside it. Open
  // worlds respawn by their own rules (open/core/respawn.ts).
  if (!g.spec.open && g.area.rooms.find((r) => r.id === g.roomOf(p.x, g.side ? p.y - 0.01 : p.y))?.beat !== "boss") {
    g.d.checkpoint = { area: areaId, x: p.x, y: p.y };
  }
  g.d.pl.swing = null;
  g.d.pl.dashT = 0;
  p.invulnT = Math.max(p.invulnT, 0.5);
  g.emit({ t: "area", from, to: areaId });
  const s = g.d.state;
  g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
  // In an open area the region is the district the player arrives in, not the area's start district.
  enteredRegion(g, area.open ? districtAt(area, p.x, p.y) : area.regionId);
}

export function enteredRegion(g: Game, region: string): void {
  const first = !g.d.regionsSeen.includes(region);
  if (first) {
    g.d.regionsSeen.push(region);
    const r = g.spec.regions.find((x) => x.id === region);
    // The banner names the place; the model's intro line, when it says something else, goes underneath.
    if (r) g.emit({ t: "banner", text: r.name, sub: r.intro && r.intro !== r.name ? r.intro : "" });
  }
  g.signal("enter_region", region, 0);
}

/* --------------------------------------------------------- checkpoints */

export function setCheckpoint(g: Game, x: number, y: number, heal: boolean): void {
  g.d.checkpoint = { area: g.area.id, x, y };
  if (heal) {
    const p = g.player;
    p.hp = p.maxHp;
    g.d.state.player.hp = p.hp;
  }
  g.emit({ t: "checkpoint", x, y });
}

export function openCampfire(g: Game, e: Entity): void {
  setCheckpoint(g, e.x, e.y, true);
  g.emit({ t: "object", id: e.id, ref: e.ref, type: e.variant, state: "use", x: e.x, y: e.y });
  if (g.d.drafts > 0) openDraft(g);
}

export function openSign(g: Game, name: string, text: string): void {
  const s = g.d.state;
  s.mode = "dialogue";
  g.d.dialogue = { id: "sign", node: "" };
  s.dialogue = { id: "sign", who: "sign", name, text, emote: "neutral", choices: [] };
  g.emit({ t: "dialogue", state: "open", id: "sign" });
}

/* -------------------------------------------------------- death, end */

/** The player falls; `cause` is the hit that did it, for the death line (guide/death.ts). */
export function playerDie(g: Game, cause: HitOpts | null = null): void {
  const p = g.player;
  if (!p.alive) return;
  const s = g.d.state;
  const card = deathCard(g, cause);
  s.deathText = card.line;
  s.deathTitle = card.title;
  p.alive = false;
  p.hp = 0;
  p.vx = p.vy = 0;
  s.player.hp = 0;
  setAnim(p, "dead");
  s.stats.deaths++;
  g.d.deadT = 0;
  g.d.pl.swing = null;
  g.d.pl.dashT = 0;
  g.emit({ t: "death", id: p.id, kind: "player", ref: "player", x: p.x, y: g.side ? p.y - p.h / 2 : p.y });
  g.shake(0.5);
  g.signal("player_died", "", 0);
  if (s.mode === "playing") s.mode = "dead";
}

export function respawn(g: Game): void {
  const d = g.d;
  const s = d.state;
  const cp = d.checkpoint;
  resetBoss(g);
  unsealAll(g);
  if (cp.area !== g.area.id) loadArea(g, cp.area, "", { x: cp.x, y: cp.y });
  // The checkpoint may be an arrival point beside the way in: never walk straight back out.
  d.exitGuard = true;
  const p = g.player;
  p.x = cp.x;
  p.y = cp.y;
  p.vx = p.vy = 0;
  p.alive = true;
  p.hp = p.maxHp;
  s.player.hp = p.hp;
  p.burnT = p.poisonT = p.chillT = p.stunT = 0;
  p.invulnT = (g.side ? SIDE.hurtInvuln : TOP.hurtInvuln) * 1.5;
  d.pl.safeX = cp.x;
  d.pl.safeY = cp.y;
  d.pl.hurtLock = 0;
  d.pl.pound = 0;
  d.pl.climbing = false;
  setAnim(p, "idle");
  // Respawn safely: clear hostile shots and push nearby enemies back.
  for (const e of s.entities as Entity[]) {
    if (e.team === Team.Hostile && (e.kind === "projectile" || e.kind === "zone")) g.remove(e);
    else if (e.kind === "enemy" && e.alive && Math.abs(e.x - p.x) < 4 && Math.abs(e.y - p.y) < 4) {
      e.spawnT = Math.max(e.spawnT, 1);
      e.x += e.x < p.x ? -3 : 3;
    }
  }
  s.mode = "playing";
  delete s.deathText;
  delete s.deathTitle;
  s.music = g.spec.look.music.explore;
  g.emit({ t: "respawn", x: p.x, y: p.y });
  g.emit({ t: "ambience", lighting: s.lighting, weather: s.weather, music: s.music });
}

/** Longest a held ending waits for the open conversation to close (two minutes), so a run never hangs. */
export const END_HOLD_TICKS = 120 * TICK_HZ;

export function endGame(g: Game, result: "won" | "lost", text: string): void {
  const s = g.d.state;
  if (s.mode === "won" || s.mode === "lost") return;
  // In a regional game, an ending that fires while a conversation is open waits for it to close (#155):
  // the verdict line and the banner of the same event are read before the end card covers them.
  if (!g.spec.open && g.d.dialogue) {
    if (!g.d.pendingEnd) g.d.pendingEnd = { result, text, tick: s.tick };
    return;
  }
  // A held ending is final: an ending that fires before it is released (a dialogue_ended rule that wins,
  // after a wrong accusation's held lose) does not replace it.
  const held = g.d.pendingEnd;
  if (held) {
    result = held.result;
    text = held.text;
    delete g.d.pendingEnd;
  }
  s.mode = result;
  g.d.endText = text;
  s.dialogue = null;
  if (result === "won") s.music = "triumphant";
  g.emit({ t: "end", result, text });
}

/**
 * End a held ending (#155): when its conversation has closed, or `force` after END_HOLD_TICKS
 * (the conversation is closed for the player). Nothing happens when nothing is held.
 */
export function releaseEnd(g: Game, force = false): void {
  const p = g.d.pendingEnd;
  if (!p) return;
  if (g.d.dialogue && !force) return;
  if (g.d.dialogue) {
    g.emit({ t: "dialogue", state: "close", id: g.d.dialogue.id });
    g.d.dialogue = null;
    g.d.state.dialogue = null;
    if (g.d.state.mode === "dialogue") g.d.state.mode = "playing";
  }
  delete g.d.pendingEnd;
  endGame(g, p.result, p.text);
}
