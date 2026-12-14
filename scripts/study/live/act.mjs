// The person-like player of play-live.mjs: reads what the screen tells a player (the guide's
// instruction, its "how" line and marker, the tracker, the cards) and answers with real keyboard
// input through the page, using the game's own bindings (runtime/src/input/bindings.ts and
// openBindings.ts). It is a simple player on purpose: where it makes no progress for a while it
// records a stuck beat with everything it saw and tried, and in tour mode jumps ahead by injection.
import { hudText } from "./page.mjs";
import { routeTop, roadRoute, sideProbe, project, stepAlong, axisKeys, routeSide, sideReach } from "./nav.mjs";
import { pickRide, steerPlan, routeLength, needsFeet, dismountNow, Approach, RIDE_OVER, RUN_OVER, footSteer, turnMs } from "./travel.mjs";
import { Walker } from "./walker.mjs";
import { survivalStep, craftWith, placeWith, needAction, carriedLight, nearestLight, lightItems, approachPoint, solidAround, PLACE_NEAR, WARM_ENOUGH, STATION_REACH, AT_SIDE } from "./survive.mjs";

const SLICE = 20; // ticks of input between two looks at the screen
const WALK_SLICE = 10; // shorter while walking a route, so a turn is not overshot

/** A guide/quest signature that ignores running counts, so "2 of 5" ticking up is progress, not a new step. */
const norm = (t) => (t || "").replace(/\d+/g, "#");
const angDiff = (a) => {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
};

/**
 * Where to step to get out of a telegraph's area from (px, py): a direction, or null when outside it.
 * Circle: away from the centre. Ring: out of the band. Line and rect: sideways off the line. Cone: away
 * from its tip, sideways.
 */
export function escapeFrom(t, px, py, pad = 0.6) {
  const rx = px - t.x, ry = py - t.y, d = Math.hypot(rx, ry);
  const away = d > 0.01 ? { x: rx / d, y: ry / d } : { x: 1, y: 0 };
  switch (t.shape) {
    case "circle":
      return d < t.r + pad ? away : null;
    case "ring":
      return Math.abs(d - t.r) < t.w / 2 + pad ? (d < t.r ? { x: -away.x, y: -away.y } : away) : null;
    case "line":
    case "rect": {
      const ux = Math.cos(t.dir), uy = Math.sin(t.dir);
      const along = rx * ux + ry * uy, perp = rx * -uy + ry * ux;
      if (along < -pad || along > t.r + pad || Math.abs(perp) > t.w / 2 + pad) return null;
      const side = perp >= 0 ? 1 : -1;
      return { x: -uy * side, y: ux * side };
    }
    case "cone": {
      if (d > t.r + pad) return null;
      let a = Math.atan2(ry, rx) - t.dir;
      while (a > Math.PI) a -= Math.PI * 2;
      while (a < -Math.PI) a += Math.PI * 2;
      if (Math.abs(a) > t.w + 0.2) return null;
      const side = a >= 0 ? 1 : -1;
      const ux = Math.cos(t.dir), uy = Math.sin(t.dir);
      return { x: -uy * side * 0.7 + away.x * 0.3, y: ux * side * 0.7 + away.y * 0.3 };
    }
    default:
      return null;
  }
}

/** --mode passive: foes closer than this (tiles) are run from. */
export const PASSIVE_KEEP = 4;

/**
 * --mode passive: the spot to wait at, worked out in the page from the built world (like nav.mjs routeTop):
 * the floor cell reachable from the player inside an open 5x5 patch (a room, not a corridor or a doorway),
 * farthest from what the game asks the player to look after: the targets of active defend steps, else the
 * guide's marker, else where the player stands. `fixed` ({x, y}, --passive-spot) is used as given.
 * Returns { x, y, from } or null when the area is not known.
 */
export function hideSpot(args) {
  const [px, py, fixed] = args ?? [];
  const c = document.querySelector("[data-gen-player]")?.__genPlayer;
  const s = c?.state;
  const area = c?.builtWorld?.areas?.[s?.areaId];
  if (!area) return null;
  if (fixed) return { x: fixed.x, y: fixed.y, from: [] };
  const W = area.w, H = area.h;
  const solid = (x, y) => x < 0 || y < 0 || x >= W || y >= H || (c.sim?.solidAt ? c.sim.solidAt(x + 0.5, y + 0.5) : area.tiles[y * W + x] !== 0);
  const from = [];
  for (const q of s.quests ?? []) {
    if (q.state !== "active") continue;
    const o = c.spec?.quests?.find((x) => x.id === q.id)?.stages?.[q.stage]?.objective;
    if (o?.type !== "defend") continue;
    const e = (s.entities ?? []).find((x) => x.kind === "object" && x.ref === o.ref);
    if (e) from.push({ x: e.x, y: e.y, ref: o.ref });
  }
  const g = s.guide?.target;
  if (!from.length && g && g.area === s.areaId) from.push({ x: g.x, y: g.y, ref: "guide marker" });
  if (!from.length) from.push({ x: px, y: py, ref: "start" });
  const sx = Math.floor(px), sy = Math.floor(py);
  if (solid(sx, sy)) return null;
  const seen = new Uint8Array(W * H);
  const queue = [sx + sy * W];
  seen[sx + sy * W] = 1;
  let best = null, bestD = -1;
  for (let i = 0; i < queue.length; i++) {
    const x = queue[i] % W, y = Math.floor(queue[i] / W);
    let open = true;
    for (let dy = -2; dy <= 2 && open; dy++) for (let dx = -2; dx <= 2 && open; dx++) if (solid(x + dx, y + dy)) open = false;
    if (open) {
      const d = Math.min(...from.map((f) => Math.hypot(x + 0.5 - f.x, y + 0.5 - f.y)));
      if (d > bestD) {
        bestD = d;
        best = { x: x + 0.5, y: y + 0.5 };
      }
    }
    for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) {
      if (nx < 0 || ny < 0 || nx >= W || ny >= H || seen[nx + ny * W] || solid(nx, ny)) continue;
      seen[nx + ny * W] = 1;
      queue.push(nx + ny * W);
    }
  }
  return best ? { ...best, from } : null;
}

/**
 * --mode passive: which way to run from the foes close by: away from each, the nearest counting most,
 * with a pull toward the waiting spot when that does not lead back toward them. A unit vector.
 */
export function fleeVector(px, py, foes, spot) {
  let vx = 0, vy = 0;
  for (const f of foes) {
    const dx = px - f.x, dy = py - f.y, d = Math.max(0.3, Math.hypot(dx, dy));
    vx += dx / (d * d * d);
    vy += dy / (d * d * d);
  }
  let n = Math.hypot(vx, vy);
  if (n < 1e-9) return { x: 1, y: 0 };
  vx /= n;
  vy /= n;
  if (spot) {
    const hx = spot.x - px, hy = spot.y - py, hd = Math.hypot(hx, hy);
    if (hd > 0.5 && (hx * vx + hy * vy) / hd > 0) {
      vx += (0.4 * hx) / hd;
      vy += (0.4 * hy) / hd;
      n = Math.hypot(vx, vy);
      vx /= n;
      vy /= n;
    }
  }
  return { x: vx, y: vy };
}

export class Player {
  constructor(h) {
    this.h = h;
    this.prev = null;
    this.lights = []; // torches and fires this player placed: places to warm up at (survive.mjs)
    this.warming = false;
    this.seen = { area: new Set(), region: new Set(), wave: new Set(), boss: new Set(), vehicle: new Set(), dialogue: new Set(), building: 0, night: 0, shop: new Set(), menu: new Set(), help: false, map: false, pause: false };
    this.lastGuideBeat = -1e9;
    this.lastPeriodic = 0;
    this.progress = { sig: "", tick: 0, best: Infinity, episodes: 0, tried: [] };
    this.route = null;
    if (this.walker) this.walker.route = null;
    this.routeFor = "";
    this.choiceN = 0;
    this.ended = false;
    this.interactTries = 0;
  }

  // ------------------------------------------------------------ the opening: title, intro, briefing
  async opening() {
    const { h } = this;
    let s = await h.S();
    if (s.mode === "title") await h.shot("title", await this.text());
    const shown = new Set();
    for (let i = 0; i < 60; i++) {
      s = await h.S();
      if (s.mode === "playing" && !s.dialogue) break;
      if (s.mode === "title") {
        await this.press("Enter");
      } else if (s.mode === "intro") {
        const t = await this.text();
        if (!shown.has(t)) {
          shown.add(t);
          await h.shot(`intro_${shown.size}`, t);
        }
        await this.press("Enter");
      } else if (s.mode === "dialogue") {
        await this.dialogue(s);
      } else if (s.mode === "offer" || s.mode === "levelup" || s.mode === "shop" || s.mode === "menu") {
        break;
      } else await h.page.waitForTimeout(500);
      await h.page.waitForTimeout(700);
    }
    // The goal briefing card over the first frame of play.
    const brief = await h.page.$(".gx-brief");
    if (brief) {
      await h.shot("briefing", await this.text());
      await this.press("Enter");
      await h.page.waitForTimeout(400);
    }
    await h.waitTicks(10);
    await h.shot("first_play", (await h.S())?.guide?.text ?? "");
    this.prev = await h.S();
    this.lastPeriodic = this.prev.tick;
    this.progress.tick = this.prev.tick;
  }

  text() {
    return this.h.page.evaluate(hudText);
  }

  /** A key press through the game's bindings (play-live.mjs keys.press). */
  async press(k) {
    await this.h.keys.press(k);
  }

  /** Forget the step being worked on (a new state was loaded). */
  reset() {
    this.ended = false;
    this.route = null;
    if (this.walker) this.walker.route = null;
    this.droute = null;
    this.prev = null;
    this.progress = { sig: "", tick: 0, best: Infinity, episodes: 0, tried: [] };
  }

  // ------------------------------------------------------------ the main loop
  /**
   * Play until the game ends (or the budget does). With `limitSec`, stop after that many sim seconds or
   * when the mission active at the start passes. Returns why it stopped.
   */
  async play({ limitSec = 0 } = {}) {
    const { h } = this;
    const s0 = await h.S();
    const startTick = s0?.tick ?? 0;
    const mission = s0?.quests.find((q) => q.state === "active" && q.kind)?.id ?? "";
    if (this.prev === null) this.prev = s0;
    this.lastPeriodic = startTick;
    this.progress.tick = startTick;
    for (;;) {
      if (h.left() <= 0) throw new h.Budget();
      let s = await h.S();
      if (!s) {
        await h.page.waitForTimeout(1000);
        continue;
      }
      const tap = await h.page.evaluate(() => {
        const st = window.__study;
        return st ? st.events.splice(0) : [];
      });
      await this.observe(s, tap);
      if (this.ended) return s.mode === "won" || s.mode === "lost" ? s.mode : "gave up";
      // A beat's screenshot can take wall seconds: act on what the screen shows now, not before the shot
      // (the live run crafted from where it had stood before a shot and was told no Workbench was near).
      s = (await h.S()) ?? s;
      if (limitSec && (s.tick - startTick) / 60 >= limitSec) return "time";
      if (limitSec && mission && s.quests.find((q) => q.id === mission)?.state === "done") {
        await h.waitTicks(60);
        await h.shot("segment_done", `${mission} passed`);
        return "passed";
      }
      if (h.opts.simLimit && h.simSec(s) >= h.opts.simLimit) {
        await h.shot("sim_limit", `stopped after ${h.simSec(s)} sim seconds`);
        return "sim limit";
      }
      if (s.paused) {
        await this.press("Escape");
        await h.page.waitForTimeout(500);
        continue;
      }
      switch (s.mode) {
        case "playing":
        case "transition":
          if (h.opts.mode === "passive") await this.passive(s);
          else await this.act(s);
          break;
        case "dialogue":
          await this.dialogue(s);
          break;
        case "levelup":
          await this.levelup(s);
          break;
        case "shop":
          await this.shop(s);
          break;
        case "offer":
          await h.keys.release();
          await h.page.waitForTimeout(500);
          await this.press("Enter");
          await h.page.waitForTimeout(800);
          break;
        case "failed":
          await h.keys.release();
          await this.press("Enter");
          await h.page.waitForTimeout(1000);
          break;
        case "dead":
          await h.keys.release();
          await h.page.waitForTimeout(800);
          await this.press("Enter");
          await h.page.waitForTimeout(1200);
          break;
        case "menu":
          await h.keys.release();
          await this.press("Escape");
          await h.page.waitForTimeout(600);
          break;
        case "sleep":
          await h.waitTicks(60);
          break;
        case "title":
        case "intro":
          await this.press("Enter");
          await h.page.waitForTimeout(700);
          break;
        case "won":
        case "lost":
          return s.mode;
        default:
          await h.page.waitForTimeout(500);
      }
      // Passive play makes no progress on purpose: it waits for the game to end or the budget to run out.
      if (h.opts.mode !== "passive") await this.checkStuck(await h.S());
      await this.periodic();
    }
  }

  async periodic() {
    const s = await this.h.S();
    if (!s || s.mode !== "playing") return;
    // On a long drive a picture every half minute is the same street again (and costs most in 3D):
    // while driving away from the marker's neighbourhood, take one only every three periods.
    const t = s.guide?.t;
    const far = t && t.area === s.area ? Math.hypot(t.x - (s.o?.vx ?? s.x), t.y - (s.o?.vy ?? s.y)) > 30 : true;
    const every = s.o?.vehicle && Math.abs(s.o.vehicle.speed) > 2 && far ? this.h.opts.shotEvery * 3 : this.h.opts.shotEvery;
    if ((s.tick - this.lastPeriodic) / 60 >= every) {
      this.lastPeriodic = s.tick;
      await this.h.shot("periodic", s.guide?.text ?? "");
    }
  }

  // ------------------------------------------------------------ what changed: beats
  async observe(s, events) {
    const { h } = this;
    const p = this.prev ?? s;
    const beats = [];
    const add = (name, note) => beats.push([name, note]);
    for (const e of events) {
      h.log({ kind: "event", ...e });
      switch (e.t) {
        case "quest":
          add(`quest_${e.state}`, `${e.quest}: ${e.text}`);
          break;
        case "mission":
          if (e.state !== "offered") add(`mission_${e.state}`, `${e.title}: ${e.text}`);
          break;
        case "boss":
          if (e.state === "intro" && !this.seen.boss.has(e.ref)) {
            this.seen.boss.add(e.ref);
            add(`boss_${e.ref}`, e.bark);
            // --boss-touch: walk into it during its first seconds, once per boss (see touchBoss).
            if (this.h.opts.bossTouch !== false) this.touch = { ref: e.ref, intro: e.tick ?? s.tick, hurt: 0, hits: 0, phase: "approach" };
          } else if (e.state !== "intro") add(`boss_${e.state}`, `${e.ref} phase ${e.phase}${e.bark ? `: ${e.bark}` : ""}`);
          break;
        case "wave":
          if (e.state === "start" && !this.seen.wave.has(`${s.area}:${e.n}`)) {
            this.seen.wave.add(`${s.area}:${e.n}`);
            add(`wave_${e.n}_of_${e.of}`, "");
          }
          break;
        case "area":
          if (!this.seen.area.has(e.to)) {
            this.seen.area.add(e.to);
            add(`area_${e.to}`, `from ${e.from}`);
          }
          break;
        case "clock":
          if (e.phase === "night" && this.seen.night < 3) {
            this.seen.night++;
            add("nightfall", `day ${e.day}`);
          }
          break;
        case "act":
          add(`act_${e.n}`, `${e.title}: ${e.text}`);
          break;
        case "building":
          if (e.state === "enter" && this.seen.building < 6) {
            this.seen.building++;
            add("building", "went into a building");
          }
          break;
        case "wanted":
          if (e.from === 0 && e.level > 0) add("wanted", `${e.level} star(s)`);
          break;
        case "busted":
        case "call":
        case "companion":
        case "property":
        case "tame":
          add(e.t, e.text ?? e.name ?? e.npc ?? e.property ?? e.creature ?? "");
          break;
        case "job":
          if (e.state !== "step") add(`job_${e.state}`, e.text);
          break;
        case "death":
          // A death is what the sim says is one: the player's own death event (modes.ts).
          if (e.kind === "player") {
            this.lastDeathTick = e.tick;
            this.death(s.mode === "dead" ? s : p);
          }
          break;
        case "crash":
          if (this.trip && s.o?.vehicle && e.id === s.o.vehicle.entity) this.trip.crashes++;
          break;
        case "vehicle":
          if (e.state === "skid" && this.trip && s.o?.vehicle && e.id === s.o.vehicle.entity) this.trip.skids++;
          if (e.state === "enter" && !this.seen.vehicle.has(e.ref)) {
            this.seen.vehicle.add(e.ref);
            add(`vehicle_${e.ref}`, "got in");
          } else if (e.state === "wreck") add("vehicle_wrecked", e.ref);
          break;
        case "player_hurt":
          if (this.touch?.phase === "touching") {
            this.touch.hurt += e.dmg ?? 0;
            this.touch.hits++;
          }
          break;
        case "respawn":
          // A respawn with no death before it is a hazard touch or a fall into a pit: some health lost and
          // put back on the last safe ground (player/common.ts). Listed apart from deaths.
          // One touch can put the player back twice in a row: one touch per health loss, merged within a second.
          if (e.tick - (this.lastDeathTick ?? -1e9) > 600 && e.tick - (this.lastHazardTick ?? -1e9) > 60) {
            this.lastHazardTick = e.tick;
            const hz = { tick: e.tick, sim: this.h.simSec(s), area: s.area, from: p.x !== undefined ? [+p.x.toFixed(1), +p.y.toFixed(1)] : null, to: [+e.x.toFixed(1), +e.y.toFixed(1)], hp: `${Math.round(s.hp)}/${s.maxHp}` };
            (this.h.run.hazards ??= []).push(hz);
            this.h.log({ kind: "hazard", ...hz });
            if ((this.h.run.hazards.length ?? 0) <= 5) add("hazard", `put back on safe ground at ${hz.to.join(",")} (was at ${hz.from?.join(",")}), health ${hz.hp}`);
          }
          break;
        case "end":
          this.endEvent = e;
          break;
        default:
      }
    }
    // Open world: a district never seen before.
    if (s.o?.region && !this.seen.region.has(s.o.region)) {
      this.seen.region.add(s.o.region);
      if (this.seen.region.size > 1) add(`district_${s.o.region}`, "");
    }
    // A new step from the guide without a quest event (a key to fetch first, a door to find).
    const gNew = norm(s.guide?.text), gOld = norm(p.guide?.text);
    if (gNew && gNew !== gOld && !beats.some(([n]) => n.startsWith("quest_") || n.startsWith("mission_")) && (s.tick - this.lastGuideBeat) / 60 > 4) {
      this.lastGuideBeat = s.tick;
      add("guide", s.guide.text);
    }
    // Cards and screens.
    if (s.mode !== p.mode || (s.mode === "dialogue" && s.dialogue?.text !== p.dialogue?.text)) {
      switch (s.mode) {
        case "dialogue": {
          const k = `${s.dialogue?.id}:${s.dialogue?.text}`;
          if (!this.seen.dialogue.has(k) && this.seen.dialogue.size < 60) {
            this.seen.dialogue.add(k);
            add("dialogue", `${s.dialogue?.name}: ${s.dialogue?.text}${s.dialogue?.choices?.length ? ` [${s.dialogue.choices.map((c) => c.text).join(" / ")}]` : ""}`);
          }
          break;
        }
        case "shop":
          if (!this.seen.shop.has(s.shop?.npc)) {
            this.seen.shop.add(s.shop?.npc);
            add("shop", `${s.shop?.npc}: ${s.shop?.items.map((i) => `${i.item} ${i.price}`).join(", ")}`);
          }
          break;
        case "levelup":
          add("levelup", `level ${s.level}: ${s.draft.join(", ")}`);
          break;
        case "offer":
          add("offer", `${s.o?.offer?.title}: ${s.o?.offer?.first}`);
          break;
        case "failed":
          add("mission_failed_card", `${s.o?.failed?.title}: ${s.o?.failed?.why}`);
          break;
        case "dead": {
          // Counted by the death event; the death screen adds its text (or counts it when the event was missed).
          const last = this.h.run.deaths[this.h.run.deaths.length - 1];
          if (last && s.tick - (this.lastDeathTick ?? -1e9) < 180) last.text = s.deathText || last.text;
          else this.death(s);
          add("death", s.deathText);
          break;
        }
        case "won":
        case "lost":
          // Recorded by the ending capture below (the sim's end event, or this mode without one).
          this.endEvent ??= { t: "end", result: s.mode, text: "", tick: s.tick };
          break;
        case "title":
          // Back on the title after an ending: the game restarted behind the end card.
          if (p.mode === "won" || p.mode === "lost" || this.endEvent) {
            const f = { tick: s.tick, sim: h.simSec(s), what: "the game restarted after the end card (back on the title)" };
            h.run.restartAfterEnd = f;
            h.log({ kind: "finding", ...f });
            add("restarted_after_end", f.what);
            this.ended = true;
          }
          break;
        case "menu":
          if (!this.seen.menu.has(s.o?.menu)) {
            this.seen.menu.add(s.o?.menu);
            add(`menu_${s.o?.menu}`, "");
          }
          break;
        case "sleep":
          add("sleep", "");
          break;
        default:
      }
    }
    if (s.kind !== p.kind || (s.fallback && !p.fallback)) {
      h.run.renderers.push({ kind: s.kind, tick: s.tick, fallback: s.fallback });
      add("renderer", `renderer ${p.kind} -> ${s.kind}${s.fallback ? " (fallback notice shown)" : ""}`);
    }
    this.prev = s;
    for (const [name, note] of beats.slice(0, 4)) await h.shot(name, note);
    if (this.endEvent && !this.ended) await this.ending(this.endEvent);
    for (const [name, note] of beats.slice(4)) h.record(name, note, "", s);
    // The help panel and the map once each, early, as a curious person would open them.
    if (s.mode === "playing" && !this.seen.help && h.simSec(s) > 20) {
      this.seen.help = true;
      await this.peek("KeyH", "what_now");
    }
    if (s.mode === "playing" && s.open && !this.seen.map && h.simSec(s) > 40) {
      this.seen.map = true;
      await this.peek("KeyM", "map");
    }
    // The weapon wheel once in an open world, when there is more than one weapon to pick from (held V).
    if (s.mode === "playing" && s.open && !this.seen.wheel && h.simSec(s) > 50 && !s.o?.vehicle && [s.weapons.primary, s.weapons.secondary, s.weapons.special].filter(Boolean).length > 1) {
      this.seen.wheel = true;
      await h.keys.release();
      await h.keys.down("KeyV");
      await h.page.waitForTimeout(1500);
      await h.shot("weapon_wheel", await this.text(), { raw: true });
      await h.keys.up("KeyV");
      await h.page.waitForTimeout(400);
    }
    if (s.mode === "playing" && !this.seen.pause && h.simSec(s) > 60) {
      this.seen.pause = true;
      await this.peek("Escape", "pause_menu");
    }
  }

  /**
   * The game ended (the sim's end event): press nothing (the page blocks the script's keys from that event
   * on, page.mjs), let the end card come up fully, take it with the DOM pass, keep its text, and end the run.
   */
  async ending(e) {
    const { h } = this;
    this.ended = true;
    await h.keys.release().catch(() => {});
    await h.page.waitForTimeout(1500);
    const s = await h.S();
    const text = await this.text();
    h.run.ending = { result: e.result, endText: e.text ?? "", title: e.title ?? "", card: text, tick: e.tick ?? s?.tick, sim: +(((e.tick ?? s?.tick ?? 0)) / 60).toFixed(1), modeAtShot: s?.mode };
    h.log({ kind: "ending", ...h.run.ending });
    await h.shot(`ending_${e.result}`, text, { raw: true });
    if (s && s.mode === "title") {
      h.run.restartAfterEnd = { tick: s.tick, sim: h.simSec(s), what: "the game restarted after the end card (back on the title)" };
      h.log({ kind: "finding", ...h.run.restartAfterEnd });
    }
  }

  /** Open a screen, take its picture and close it again. */
  async peek(key, name) {
    const { h } = this;
    await h.keys.release();
    await this.press(key);
    await h.page.waitForTimeout(1200);
    await h.shot(name, await this.text(), { raw: true });
    await this.press(key === "KeyM" ? "KeyM" : "Escape");
    await h.page.waitForTimeout(600);
    const s = await h.S();
    if (s?.paused || s?.mode === "menu") {
      await this.press("Escape");
      await h.page.waitForTimeout(600);
    }
  }

  death(s, how = "") {
    const killer = s.near.find((n) => n.kind === "enemy" || n.kind === "boss");
    const d = { tick: s.tick, sim: this.h.simSec(s), area: s.area, region: s.o?.region, pos: s.x !== undefined ? [+s.x.toFixed(1), +s.y.toFixed(1)] : null, text: s.deathText || how, nearest: killer ? `${killer.ref} at ${killer.d} tiles` : "", boss: s.boss?.name ?? "", guide: s.guide?.text ?? "" };
    this.h.run.deaths.push(d);
  }

  // ------------------------------------------------------------ cards
  async dialogue(s) {
    const { h } = this;
    await h.keys.release();
    const ch = s.dialogue?.choices ?? [];
    if (ch.length) {
      // First choice by default; "vary" walks through the answers across the game.
      let pick = 0;
      if (h.opts.choice === "vary") pick = this.choiceN++ % ch.length;
      while (pick < ch.length && !ch[pick].enabled) pick++;
      if (pick >= ch.length) pick = 0;
      // Let the text finish (a press finishes the typewriter first), then move down to the answer.
      await this.press("KeyE");
      await h.page.waitForTimeout(500);
      for (let i = 0; i < pick; i++) {
        await this.press("ArrowDown");
        await h.page.waitForTimeout(150);
      }
      await this.press("Enter");
    } else {
      await this.press("KeyE");
    }
    await h.page.waitForTimeout(700);
  }

  async levelup(s) {
    const { h } = this;
    await h.keys.release();
    await h.page.waitForTimeout(600);
    await this.press("Enter");
    await h.page.waitForTimeout(800);
    const n = await h.S();
    if (n?.mode === "levelup") {
      // Confirm did not pick: click the first card as a mouse user would.
      await h.page.evaluate(() => document.querySelector(".gx-ui [data-gx-nav], .gx-ui .gx-card, .gx-ui button")?.click());
      await h.page.waitForTimeout(800);
    }
  }

  async shop(s) {
    const { h } = this;
    await h.keys.release();
    await h.page.waitForTimeout(500);
    // A person buys one thing they can afford, then leaves: rounds for a gun they carry when the shop
    // has them, else the first affordable item. The keyboard selection is moved onto it first (the shop
    // opens with focus on some row; Enter buys the focused one).
    const k = `bought:${s.shop?.npc}`;
    if (!this.seen.shop.has(k) && s.shop?.items.some((i) => i.affordable)) {
      this.seen.shop.add(k);
      const ammo = await h.page.evaluate(() => {
        const c = document.querySelector("[data-gen-player]").__genPlayer;
        const w = c.state.player.weapons;
        const held = [w.primary, w.secondary, w.special, ...Object.keys(c.state.player.inventory)];
        return (c.spec.weapons || []).filter((x) => held.includes(x.id) && x.ammo).map((x) => x.ammo);
      });
      let i = s.shop.items.findIndex((x) => x.affordable && ammo.includes(x.item));
      if (i < 0) i = s.shop.items.findIndex((x) => x.affordable);
      const focused = () => h.page.evaluate(() => [...document.querySelectorAll(".gx-ui .gx-shop-row")].indexOf(document.activeElement));
      let at = await focused();
      for (let n = 0; n < 16 && at !== i; n++) {
        await this.press(at < i ? "ArrowDown" : "ArrowUp");
        await h.page.waitForTimeout(150);
        at = await focused();
      }
      if (at !== i) {
        // The keys did not reach it (focus elsewhere): click it as a mouse user would.
        await h.page.evaluate((n) => document.querySelectorAll(".gx-ui .gx-shop-row")[n]?.click(), i);
      } else await this.press("Enter");
      await h.page.waitForTimeout(600);
      const label = await h.page.evaluate((n) => document.querySelectorAll(".gx-ui .gx-shop-row")[n]?.getAttribute("aria-label") ?? "", i);
      h.log({ kind: "bought", item: s.shop.items[i].item, label, by: at === i ? "keys" : "click", ammo: ammo.includes(s.shop.items[i].item), tick: s.tick });
      await h.shot("shop_bought", `${label}`, { raw: true });
    }
    await this.press("Backspace");
    await h.page.waitForTimeout(700);
    const n = await h.S();
    if (n?.mode === "shop") {
      await h.page.evaluate(() => [...document.querySelectorAll(".gx-ui button")].find((b) => /leave/i.test(b.textContent || ""))?.click());
      await h.page.waitForTimeout(700);
    }
  }

  // ------------------------------------------------------------ playing
  /** One slice of play: pick what to do from the guide and the screen, hold the keys for a few ticks. */
  async act(s) {
    const { h } = this;
    if (s.x === undefined) return h.waitTicks(SLICE);
    const foe = this.foe(s);
    let tgt = s.guide?.t && s.guide.t.area === s.area ? s.guide.t : null;
    // Losing the law has no marker: head away from the search circle, as the how line says.
    if (!tgt && s.open && s.o?.wanted > 0) tgt = this.escapeTarget(s);
    const dist = tgt ? Math.hypot(tgt.x - s.x, tgt.y - s.y) : Infinity;
    // Fight what is close and hostile, unless the step is a drive.
    // Running from the law is not a fight unless the step says so.
    const fleeing = s.o?.wanted > 0 && !/defeat|fight|take down|kill|shoot|destroy|clear/i.test(s.guide?.text ?? "");
    this.note(s, foe, tgt);
    // --boss-touch: the first seconds after a boss's intro, walk into its body to answer "does touching it hurt".
    if (this.touch && this.touch.phase !== "done") return this.touchBoss(s);
    // A telegraphed attack about to land where the player stands: step out of it (after the reaction delay).
    const threat = !s.o?.vehicle && this.threat(s);
    if (threat) return this.evade(s, threat);
    // Weapons that fire by themselves: keep about their reach from the fight instead of walking into it.
    if (foe && !fleeing && !s.o?.vehicle && s.wpn?.auto && foe.d < Math.max(6, s.wpn.reach * 1.3)) return this.kite(s, foe);
    // A shut room (its foes keep the doors shut), or a step that will not move while foes remain: hunt them.
    const hunt = !fleeing && !s.o?.vehicle && this.huntTarget(s);
    if (hunt && !(foe && foe.d < 2.4)) return this.hunt(s, hunt);
    if (foe && !fleeing && !s.o?.vehicle && (foe.d < (s.view === "side" ? 2.6 : 2.4) || (foe.kind === "boss" && foe.d < 8))) return this.fight(s, foe);
    if (s.o?.vehicle) return this.drive(s, tgt);
    // Survival: a red Food or Warmth bar first, then a step to craft or place (often with no marker:
    // "Make 4 Planks." is done from the crafting screen wherever the player stands).
    if (s.open && s.o?.needs && (await this.tend(s))) return;
    const sv = s.open ? survivalStep(s.guide, (await this.specInfo()).items) : null;
    // A marker on a solid cell (a placed Workbench, a block to hit or use): walk to the free cell beside it,
    // nearest first, and count arriving there as being at the marker.
    const ap = tgt && !tgt.escape && s.view !== "side" && dist < 40 ? await this.approachFor(s, tgt) : null;
    const walkTo = ap ? { ...tgt, x: ap.x, y: ap.y } : tgt;
    // Within a tile of that free cell and at most two of the marker (the walker's last steps are coarse).
    const atSide = !!ap && Math.hypot(ap.x - s.x, ap.y - s.y) < AT_SIDE && dist < 2;
    if (sv && this.survivalOk(s)) {
      // A station's recipes work within its reach (BLOCKS.stationReach), not only beside it.
      if (sv.verb === "craft" && (!tgt || dist < Math.max(this.reachFor(s), STATION_REACH) || atSide)) return this.craft(s, sv);
      if (sv.verb === "place" && (!tgt || sv.here || dist < PLACE_NEAR)) return this.build(s, tgt, sv);
    }
    if (tgt && !tgt.escape && (dist < this.reachFor(s) || atSide)) return this.interact(s, tgt);
    this.travel(s, tgt);
    if (tgt && s.open && (await this.maybeRide(s, tgt))) return;
    if (tgt) return s.view === "side" ? this.sideMove(s, tgt) : this.walk(s, walkTo);
    // No marker: hunt the nearest foe (a clear-the-room step), else look around.
    if (foe) return s.view === "side" ? this.sideMove(s, foe) : this.walk(s, foe);
    return this.wander(s);
  }

  /**
   * --mode passive: a player who never attacks. Wait at the spot farthest from what the game asks to look
   * after (hideSpot), step out of telegraphs as in guide mode, and run from any foe within PASSIVE_KEEP
   * tiles (turning along the wall when pinned). No attack key is ever pressed; a weapon that fires by
   * itself still fires, as it would for a person standing still.
   */
  async passive(s) {
    const { h } = this;
    if (s.x === undefined) return h.waitTicks(SLICE);
    if (!this.spot || this.spot.area !== s.area) {
      const spot = await h.page.evaluate(hideSpot, [s.x, s.y, h.opts.passiveSpot ?? null]);
      this.spot = spot ? { ...spot, area: s.area } : { area: s.area, x: s.x, y: s.y, from: [] };
      h.log({ kind: "passive-spot", ...this.spot, tick: s.tick });
      h.run.passive ??= [];
      h.run.passive.push({ area: s.area, x: +this.spot.x.toFixed(1), y: +this.spot.y.toFixed(1), from: this.spot.from.map((f) => f.ref), tick: s.tick });
    }
    const th = this.threat(s);
    if (th) return this.evade(s, th);
    const foes = s.near.filter((n) => (n.kind === "enemy" || n.kind === "boss") && n.hp > 0 && n.d < PASSIVE_KEEP);
    if (foes.length) {
      let v = fleeVector(s.x, s.y, foes, this.spot);
      // Pinned against a wall since the last look: run along it instead, alternating the side.
      if (this.lastFlee && Math.hypot(this.lastFlee.x - s.x, this.lastFlee.y - s.y) < 0.05) {
        this.fleeTurn = -(this.fleeTurn ?? 1);
        v = { x: -v.y * this.fleeTurn, y: v.x * this.fleeTurn };
      }
      this.lastFlee = { x: s.x, y: s.y };
      if (h.opts.trace) h.log({ kind: "flee", from: foes.map((f) => `${f.ref}@${f.d}`), dir: [+v.x.toFixed(2), +v.y.toFixed(2)], tick: s.tick });
      await h.keys.hold(s.view === "side" ? [v.x > 0 ? "KeyD" : "KeyA"] : this.dirKeys(s, v.x, v.y));
      return h.waitTicks(WALK_SLICE);
    }
    this.lastFlee = null;
    const tgt = { area: s.area, x: this.spot.x, y: this.spot.y };
    if (Math.hypot(tgt.x - s.x, tgt.y - s.y) > 1) return s.view === "side" ? this.sideMove(s, tgt) : this.walk(s, tgt);
    await h.keys.release();
    return h.waitTicks(SLICE);
  }

  /**
   * The telegraph whose area holds the player, once the player has seen it for the reaction delay
   * (--react, default 0.35 s: a person reads the tell, then moves; no frame-perfect dodges). Shapes as
   * @gen/spec Telegraph: circle and ring (r, w), line and rect (length r, width w, dir), cone (r, half-angle w).
   */
  threat(s) {
    const react = (this.h.opts.react ?? 0.35) * 60;
    this.tells ??= new Map();
    const seenNow = new Set();
    let best = null;
    for (const f of s.near) {
      if ((f.kind !== "enemy" && f.kind !== "boss") || !f.tels?.length) continue;
      for (const t of f.tels) {
        const key = `${f.id}:${t.shape}:${Math.round(t.dir * 10)}:${Math.round(t.x)}:${Math.round(t.y)}`;
        seenNow.add(key);
        if (!this.tells.has(key)) this.tells.set(key, s.tick);
        if (s.tick - this.tells.get(key) < react) continue;
        const out = escapeFrom(t, s.x, s.y);
        if (out && (!best || t.t > best.t.t)) best = { t, foe: f, out };
      }
    }
    for (const k of [...this.tells.keys()]) if (!seenNow.has(k)) this.tells.delete(k);
    return best;
  }

  async evade(s, th) {
    const { h } = this;
    h.log({ kind: "evade", foe: th.foe.ref, shape: th.t.shape, at: [+s.x.toFixed(2), +s.y.toFixed(2)], to: th.out, tick: s.tick });
    if (s.view === "side") {
      await h.keys.hold([th.out.x > 0 ? "KeyD" : "KeyA", "Space"]);
      await h.waitTicks(16);
    } else {
      await h.keys.hold(this.dirKeys(s, th.out.x, th.out.y));
      await h.waitTicks(14);
    }
    await h.keys.release();
  }

  /** Auto-firing weapons: hold about 70% of the weapon's reach from the foe, circling, backing off when it closes in. */
  async kite(s, foe) {
    const { h } = this;
    const want = s.wpn.ranged ? Math.max(3, Math.min(8, s.wpn.reach * 0.7)) : Math.max(1.4, s.wpn.reach);
    const dx = foe.x - s.x, dy = foe.y - s.y, d = Math.hypot(dx, dy) || 1;
    // Circle round it (alternating the side now and then), with a pull in or out to the wanted distance.
    if (!this.circleSide || s.tick % 600 < 12) this.circleSide = this.circleSide === 1 ? -1 : 1;
    const radial = d < want * 0.8 ? -1 : d > want * 1.2 ? 1 : 0;
    let mx = (dx / d) * radial + (-dy / d) * this.circleSide * 0.8, my = (dy / d) * radial + (dx / d) * this.circleSide * 0.8;
    // Stuck against a wall while circling: turn the other way.
    if (this.lastKite && Math.hypot(this.lastKite.x - s.x, this.lastKite.y - s.y) < 0.05) {
      this.circleSide = -this.circleSide;
      mx = (dx / d) * -1;
      my = (dy / d) * -1;
    }
    this.lastKite = { x: s.x, y: s.y };
    const keys = s.view === "side" ? [mx > 0 ? "KeyD" : "KeyA"] : this.dirKeys(s, mx, my);
    await h.keys.hold(keys);
    await h.waitTicks(12);
  }

  /** The foe to hunt: a shut room's last foes, or any foe left when the step has not moved for a while. */
  huntTarget(s) {
    const stalled = this.progress.episodes >= 1 || (s.tick - this.progress.tick) / 60 > this.h.opts.stuckSec * 0.5;
    const list = s.seal?.length && (s.sealed || stalled || s.wave) ? s.seal : stalled ? s.near.filter((n) => (n.kind === "enemy" || n.kind === "boss") && n.hp > 0) : [];
    return [...list].sort((a, b) => a.d - b.d)[0] ?? null;
  }

  async hunt(s, f) {
    const { h } = this;
    const near = s.near.find((n) => n.id === f.id);
    const H = this.hunting;
    if (!H || H.id !== f.id) this.hunting = { id: f.id, since: s.tick, best: f.d };
    else if (f.d < H.best - 0.5) Object.assign(H, { best: f.d, since: s.tick });
    // Out of reach for a while (it flies, keeps its distance or sits across a gap): shoot it with a
    // ranged weapon or throw what the game gives, aiming at it.
    const stuckOnIt = (s.tick - this.hunting.since) / 60 > 4 || (f.z ?? 0) > 0.6;
    if (stuckOnIt && (s.second?.length || s.wpn?.ranged)) {
      await this.aim(s, f);
      if (s.view !== "side" && s.wpn?.aim !== "twin_stick") {
        await h.keys.hold(this.dirKeys(s, f.x - s.x, f.y - s.y));
        await h.waitTicks(3);
      }
      for (const k of s.wpn?.ranged ? ["KeyJ", ...(s.second ?? [])] : s.second) await h.keys.tap(k, 3);
      await h.keys.release();
      await h.waitTicks(6);
      h.log({ kind: "hunt-ranged", foe: f.ref, d: f.d, tick: s.tick });
      return;
    }
    if (near && near.d < 2.4 && near.los) return this.fight(s, near);
    return s.view === "side" ? this.sideMove(s, f) : this.walk(s, { area: s.area, x: f.x, y: f.y });
  }

  /**
   * Walk into the boss's body right after its intro (before its first attack ends) and hold there a moment:
   * a merge fault once left bosses harmless by touch until their first attack ended. Records health before
   * and after, the damage events while touching, the sim time since the intro and the boss's phase.
   */
  async touchBoss(s) {
    const { h } = this;
    const T = this.touch;
    const boss = s.near.find((n) => n.kind === "boss" && n.ref === T.ref) ?? s.near.find((n) => n.kind === "boss");
    const since = ((s.tick - T.intro) / 60).toFixed(2);
    const finish = (result) => {
      T.phase = "done";
      const rec = { boss: T.ref, result, hpBefore: T.hp0 ?? Math.round(s.hp), hpAfter: Math.round(s.hp), damage: T.hurt, hits: T.hits, sinceIntro: +since, touchedAt: T.at ?? null, bossPhase: s.boss ? `${s.boss.phase + 1} of ${s.boss.phases}` : "", bossHp: s.boss ? `${s.boss.hp}/${s.boss.maxHp}` : "", bossTells: boss?.tel ?? 0, tick: s.tick, sim: h.simSec(s) };
      (h.run.bossTouches ??= []).push(rec);
      h.log({ kind: "boss-touch", ...rec });
      return h.shot(`boss_touch_${T.ref}`, `${result}: health ${rec.hpBefore} -> ${rec.hpAfter}, ${T.hits} hit(s) for ${T.hurt} while touching, ${since} s after the intro`);
    };
    if (!boss || s.mode !== "playing") {
      if ((s.tick - T.intro) / 60 > 8) return finish(boss ? "could not reach it (not playing)" : "the boss was not in sight within 8 s of its intro");
      return s.view === "side" ? this.wander(s) : h.waitTicks(10);
    }
    const reach = Math.max(boss.w ?? 1, boss.h ?? 1) / 2 + 0.5;
    if (T.phase === "approach") {
      if (T.hp0 === undefined) T.hp0 = Math.round(s.hp);
      if (boss.d <= reach) {
        T.phase = "touching";
        T.at = +since;
        T.from = s.tick;
        T.hp0 = Math.round(s.hp);
      } else if ((s.tick - T.intro) / 60 > 6) return finish(`could not reach its body within 6 s (stopped ${boss.d} tiles away)`);
    }
    // Keep pushing into it, no attack.
    const dx = boss.x - s.x, dy = boss.y - s.y;
    await h.keys.hold(s.view === "side" ? [dx > 0 ? "KeyD" : "KeyA"] : this.dirKeys(s, dx, dy));
    await h.waitTicks(10);
    if (T.phase === "touching" && (s.tick - T.from) / 60 >= 1.5) {
      await h.keys.release();
      const n = await h.S();
      return finish(T.hurt > 0 || (n?.hp ?? s.hp) < T.hp0 ? "touching it hurt" : "touching it did NOT hurt");
    }
  }

  /**
   * Open worlds: get on a vehicle or mount when the marker is far by route and one is at hand (owned first,
   * then parked: live/travel.mjs pickRide). Walks to it and presses the interact key; when a dialogue opens
   * instead (a person standing at the vehicle), the dialogue is closed by the play loop and the next try
   * comes from the vehicle's other side. Returns true when it acted this slice.
   */
  async maybeRide(s, tgt) {
    const { h } = this;
    // Already riding, or a step that wants the player on foot and quiet.
    if (s.o?.vehicle || (!tgt.escape && /sneak|quiet|unseen|tail|follow|on foot/i.test(`${s.guide?.how} ${s.guide?.text}`))) return false;
    const key = `${Math.round(tgt.x / 4)}:${Math.round(tgt.y / 4)}`;
    this.rideSkip ??= [];
    let F = this.fetchRide;
    if (F && F.for !== key) F = this.fetchRide = null;
    if (!F) {
      if ((this.noRideFor ?? "") === key) return false;
      const left = this.routeFor?.startsWith(`${s.area}:`) && this.route ? routeLength({ x: s.x, y: s.y }, this.route) : Math.hypot(tgt.x - s.x, tgt.y - s.y) * 1.2;
      if (left <= RIDE_OVER) return false;
      const ride = pickRide(s.rides ?? [], { routeLeft: left, skip: this.rideSkip });
      if (!ride) {
        this.noRideFor = key;
        return false;
      }
      F = this.fetchRide = { id: ride.id, ref: ride.ref, for: key, tries: 0, side: 1, since: s.tick };
      h.log({ kind: "ride-fetch", ride: ride.ref, vk: ride.vk, owned: !!(ride.flags & (1 << 17)), d: ride.d, routeLeft: +left.toFixed(1), tick: s.tick });
    }
    const ride = (s.rides ?? []).find((r) => r.id === F.id);
    if (!ride || (s.tick - F.since) / 60 > 45 || F.tries >= 3) {
      this.rideSkip.push(F.id);
      h.log({ kind: "ride-gave-up", ride: F.ref, why: !ride ? "gone" : F.tries >= 3 ? "three presses did not get on" : "45 s without reaching it", tick: s.tick });
      this.fetchRide = null;
      return false;
    }
    if (ride.d > 1.8) {
      // Approach from the side chosen (the other side after a dialogue got in the way).
      const ax = ride.x - s.x, ay = ride.y - s.y, l = Math.hypot(ax, ay) || 1;
      const off = F.side < 0 ? { x: (-ay / l) * 1.4, y: (ax / l) * 1.4 } : { x: 0, y: 0 };
      await this.walk(s, { area: s.area, x: ride.x + off.x, y: ride.y + off.y });
      return true;
    }
    await h.keys.release();
    await h.keys.tap("KeyE", 3);
    await h.waitTicks(15);
    F.tries++;
    const n = await h.S();
    if (n?.o?.vehicle) {
      h.log({ kind: "ride-on", ride: F.ref, sim: +((n.tick - F.since) / 60).toFixed(1), tick: n.tick });
      this.fetchRide = null;
    } else if (n?.mode === "dialogue") {
      h.log({ kind: "ride-blocked-by-dialogue", ride: F.ref, who: n.dialogue?.name ?? "", tick: n.tick });
      F.side = -F.side;
    }
    return true;
  }

  /** The trip log: one record per marker the player travelled to (from, to, tiles by route, how, sim s, crashes). */
  travel(s, tgt) {
    const h = this.h;
    const key = tgt ? `${s.area}:${Math.round(tgt.x / 2)}:${Math.round(tgt.y / 2)}` : "";
    const T = this.trip;
    const here = { x: +(s.o?.vx ?? s.x).toFixed(1), y: +(s.o?.vy ?? s.y).toFixed(1) };
    if (T && T.key !== key) {
      const dt = (s.tick - T.start) / 60;
      const rec = { from: T.from, to: T.to, label: T.label, routeTiles: T.routeTiles, how: T.rode && T.foot ? `on foot + ${T.how}` : T.rode ? T.how : "on foot", sim: +dt.toFixed(1), rodeSec: +(T.rode / 60).toFixed(1), footSec: +(T.foot / 60).toFixed(1), crashes: T.crashes, skids: T.skids, condition: T.cond ?? "", reached: Math.hypot(here.x - T.to.x, here.y - T.to.y) < 4, tick: s.tick };
      if (rec.sim > 0.5) {
        (h.run.trips ??= []).push(rec);
        h.log({ kind: "trip", ...rec });
      }
      this.trip = null;
    }
    if (!tgt || s.mode !== "playing") return;
    if (!this.trip) this.trip = { key, from: here, to: { x: +tgt.x.toFixed(1), y: +tgt.y.toFixed(1) }, label: tgt.label ?? "", start: s.tick, last: s.tick, routeTiles: +Math.hypot(tgt.x - here.x, tgt.y - here.y).toFixed(0), rode: 0, foot: 0, crashes: 0, skids: 0, how: "" };
    const t = this.trip;
    if (this.routeLeft && t.foot === 0 && t.rode === 0) t.routeTiles = +this.routeLeft.toFixed(0);
    const d = s.tick - t.last;
    t.last = s.tick;
    if (s.o?.vehicle) {
      t.rode += d;
      t.how = /mount/.test(s.o.vehicle.kind) ? "ridden" : "driven";
      t.cond = `${Math.round(s.o.vehicle.hp)}/${s.o.vehicle.maxHp}`;
    } else t.foot += d;
  }

  /** What the player is about to do, kept for the stuck report (and logged each slice with --trace). */
  note(s, foe, tgt) {
    const r = { tick: s.tick, pos: [+s.x.toFixed(2), +s.y.toFixed(2)], keys: [...this.h.keys.held].join("+"), foe: foe ? `${foe.ref}@${foe.d}${foe.los ? "" : " (hidden)"}` : "", to: tgt ? [+tgt.x.toFixed(1), +tgt.y.toFixed(1)] : null, next: this.route?.[0] ? [this.route[0].x, this.route[0].y] : null };
    this.recent = [...(this.recent ?? []).slice(-7), r];
    if (this.h.opts.trace) this.h.log({ kind: "act", ...r });
  }

  /** A point well outside the search circle, away from its centre (or straight on when there is none). */
  escapeTarget(s) {
    const px = s.o.vx ?? s.x, py = s.o.vy ?? s.y;
    const c = s.o.search ?? { x: px - Math.cos(s.o.vdir ?? 0), y: py - Math.sin(s.o.vdir ?? 0), r: 10 };
    let dx = px - c.x, dy = py - c.y;
    const l = Math.hypot(dx, dy) || 1;
    if (l < 0.5) (dx = 1), (dy = 0);
    const k = (c.r + 45) / (Math.hypot(dx, dy) || 1);
    const x = Math.max(4, Math.min(s.areaW - 4, c.x + dx * k)), y = Math.max(4, Math.min(s.areaH - 4, c.y + dy * k));
    return { area: s.area, x, y, label: "away from the search circle", escape: true };
  }

  /** The free cell beside a marker on a solid cell (survive.mjs approachPoint), looked up every two sim seconds. */
  async approachFor(s, tgt) {
    const key = `${s.area}:${Math.floor(tgt.x)}:${Math.floor(tgt.y)}`;
    const c = this.apCache;
    if (c && c.key === key && s.tick - c.tick < 120) return c.ap;
    const solid = await this.h.page.evaluate(solidAround, [tgt.x, tgt.y]).catch(() => null);
    const ap = approachPoint(solid, tgt, s, c?.key === key ? c.ap : null);
    this.apCache = { key, tick: s.tick, solid, ap };
    if (ap && c?.key !== key) this.h.log({ kind: "approach", target: tgt.label ?? "", marker: [tgt.x, tgt.y], stand: [ap.x, ap.y], tick: s.tick });
    return ap;
  }

  reachFor(s) {
    const how = `${s.guide?.how} ${s.guide?.text}`;
    if (/\{interact\}|talk|speak|ask|give|deliver|hand|open|use|buy|get in|get on/i.test(how)) return 1.6;
    return 0.9;
  }

  foe(s) {
    this.ignored ??= new Map();
    return s.near.find((n) => (n.kind === "enemy" || n.kind === "boss") && n.hp > 0 && n.los && !((this.ignored.get(n.id) ?? -1) > s.tick)) ?? null;
  }

  /** Keys for a ground direction (dx, dy in world tiles), camera-relative in open worlds. */
  dirKeys(s, dx, dy) {
    const yaw = s.open ? s.yaw : 0;
    // The camera's forward on the ground is (sin yaw, -cos yaw), its right (cos yaw, sin yaw).
    const f = dx * Math.sin(yaw) - dy * Math.cos(yaw);
    const r = dx * Math.cos(yaw) + dy * Math.sin(yaw);
    const a = Math.atan2(r, f);
    const keys = [];
    const oct = Math.round(a / (Math.PI / 4));
    const m = { 0: ["KeyW"], 1: ["KeyW", "KeyD"], 2: ["KeyD"], 3: ["KeyS", "KeyD"], 4: ["KeyS"], "-4": ["KeyS"], "-3": ["KeyS", "KeyA"], "-2": ["KeyA"], "-1": ["KeyW", "KeyA"] };
    keys.push(...(m[oct] ?? ["KeyW"]));
    return keys;
  }

  async walk(s, tgt) {
    const { h } = this;
    const key = `${s.area}:${Math.round(tgt.x)}:${Math.round(tgt.y)}`;
    // The shared walker (walker.mjs): A* to the marker, re-route round what blocks, back off when pinned,
    // the road route when no walkable route exists.
    this.walker ??= new Walker(
      (a) => h.page.evaluate(routeTop, a),
      (a) => (s.open ? h.page.evaluate(roadRoute, a) : Promise.resolve(null)),
      (r) => h.log(r),
    );
    const st = await this.walker.next({ x: s.x, y: s.y, tick: s.tick }, tgt, s.area);
    this.route = this.walker.route;
    this.routeFor = key;
    this.noRoute = this.walker.noRoute;
    this.blocked = this.walker.blocked;
    const p = st.q;
    this.routeLeft = routeLength({ x: s.x, y: s.y }, this.route);
    // Overhead: walk in the direction on screen. Chase and first person: turn the view toward the way
    // (Z and X) first, then walk forward (travel.mjs footSteer), as a person steers with those cameras.
    const looking = s.open && s.cam && s.cam !== "overhead";
    if (looking) {
      // Chase and first person (travel.mjs footSteer): a timed turn toward the way, let go, then forward
      // only when facing it; close to the marker forward is let go after the slice too, so nothing keeps
      // moving while the script reads the screen.
      await h.keys.release();
      const fs = footSteer(s, p);
      if (fs.turn) {
        await h.keys.hold([fs.turnKey]);
        await h.page.waitForTimeout(turnMs(fs.turn));
        await h.keys.release();
      }
      if (!fs.forward) return;
      const quiet = /sneak|quiet|unseen|tail|follow/i.test(`${s.guide?.how} ${s.guide?.text}`);
      const keys = ["KeyW"];
      if (this.routeLeft > Math.max(RUN_OVER, 6) && !quiet) keys.push("Space");
      await h.keys.hold(keys);
      await h.waitTicks(WALK_SLICE);
      if (this.routeLeft < 6) await h.keys.release();
      return;
    }
    const keys = this.axisDirKeys(s, st.dx, st.dy);
    // Run on foot for anything over a few tiles in open worlds (the run key), unless the step wants quiet.
    if (s.open && this.routeLeft > RUN_OVER && !/sneak|quiet|unseen|tail|follow/i.test(`${s.guide?.how} ${s.guide?.text}`)) keys.push("Space");
    await h.keys.hold(keys);
    await h.waitTicks(WALK_SLICE);
  }

  /** Keys for a thresholded world offset: overhead regional games directly, open worlds camera-relative. */
  axisDirKeys(s, dx, dy) {
    if (!s.open) return axisKeys(dx, dy);
    const yaw = s.yaw;
    const f = dx * Math.sin(yaw) - dy * Math.cos(yaw);
    const r = dx * Math.cos(yaw) + dy * Math.sin(yaw);
    return axisKeys(Math.abs(r) > 0.2 ? r : 0, Math.abs(f) > 0.2 ? -f : 0);
  }

  /** Turn the view to face p (chase and first person), so an attack or a use goes where the person looks. */
  async face(s, p) {
    if (!s.open || !s.cam || s.cam === "overhead") return;
    for (let i = 0; i < 8; i++) {
      const n = (await this.h.S()) ?? s;
      const bx = p.x - n.x, by = p.y - n.y;
      const fx = Math.sin(n.yaw), fy = -Math.cos(n.yaw);
      const ang = Math.atan2(fx * by - fy * bx, fx * bx + fy * by);
      if (Math.abs(ang) < 0.2) break;
      await this.h.keys.hold([ang > 0 ? "KeyX" : "KeyZ"]);
      await this.h.waitTicks(Math.max(3, Math.min(20, Math.round(Math.abs(ang) * 12))));
      await this.h.keys.release();
    }
  }

  async wander(s) {
    // Look around: walk in one direction for a while, change it now and then.
    if (!this.wanderDir || Math.random() < 0.15) this.wanderDir = Math.floor(Math.random() * 4);
    if (s.view === "side") {
      await this.h.keys.hold([this.wanderDir % 2 ? "KeyD" : "KeyA"]);
    } else await this.h.keys.hold([["KeyW", "KeyD", "KeyS", "KeyA"][this.wanderDir]]);
    await this.h.waitTicks(SLICE);
  }

  async interact(s, tgt) {
    const { h } = this;
    await h.keys.release();
    const how = s.guide?.how ?? "";
    const text = s.guide?.text ?? "";
    // Breaking, mining and fighting are the attack button; the rest is interact.
    if (/\{attack\}/.test(how) && !/\{interact\}/.test(how)) {
      // A short step toward it first: in games that aim by facing, a swing goes where the player faces, and
      // the block in front wins over the one under the mouse (Last Light Ice: the axe kept hitting the Wreck
      // Scrap beside the Driftwood Pile it was sent to).
      if (s.open && s.view !== "side") {
        await h.keys.hold(this.dirKeys(s, tgt.x - s.x, tgt.y - s.y));
        await h.waitTicks(3);
        await h.keys.release();
      }
      await this.aim(s, tgt);
      await h.keys.tap("KeyJ", 4);
      await h.waitTicks(10);
      return;
    }
    const sv = survivalStep(s.guide, (await this.specInfo()).items);
    if (sv?.verb === "craft") return this.craft(s, sv);
    if (sv?.verb === "place") return this.build(s, tgt, sv);
    if (/\{item\}/.test(how)) {
      await h.keys.tap("KeyF", 4);
      await h.waitTicks(10);
      return;
    }
    await this.face(s, tgt);
    this.interactTries++;
    if (/hold \{interact\}/i.test(how)) await h.keys.tap("KeyE", 45);
    else await h.keys.tap("KeyE", 3);
    await h.waitTicks(12);
    // Nothing happened: shuffle closer to the marker (a counter, a door frame) and try again.
    if (this.interactTries % 3 === 0) {
      await h.keys.hold(s.view === "side" ? [tgt.x > s.x ? "KeyD" : "KeyA"] : this.dirKeys(s, tgt.x - s.x, tgt.y - s.y));
      await h.waitTicks(8);
      await h.keys.release();
    }
    if (/walk over|pick (it|them) up|walk onto/i.test(how + text)) {
      await h.keys.hold(this.dirKeys(s, tgt.x - s.x, tgt.y - s.y));
      await h.waitTicks(8);
    }
  }

  /** The spec's items and blocks, as the survival verbs need them (read once). */
  async specInfo() {
    this.specCache ??= await this.h.page.evaluate(() => {
      const c = document.querySelector("[data-gen-player]").__genPlayer;
      return {
        items: c.spec.items.map((i) => ({ id: i.id, name: i.name, kind: i.kind, n: i.n })),
        blocks: (c.spec.blocks ?? []).map((b) => ({ id: b.id, name: b.name, kind: b.kind, item: b.item ?? "" })),
      };
    });
    return this.specCache;
  }

  /**
   * Whether to try the survival step again: after three tries at the same step that changed nothing, leave
   * it to the stuck rules (a stuck beat says what the crafting screen or the build bar said).
   */
  survivalOk(s) {
    const sig = norm(s.guide?.text);
    if (this.svTry?.sig !== sig) this.svTry = { sig, n: 0 };
    return this.svTry.n < 3;
  }

  svResult(s, ok, what) {
    if (ok) {
      this.svTry = null;
      return;
    }
    this.svTry ??= { sig: norm(s.guide?.text), n: 0 };
    this.svTry.n++;
    if (this.svTry.n === 3) {
      this.h.log({ kind: "survival-failed", step: s.guide?.text, what, tick: s.tick });
      this.progress.tried.push(`${what} (3 times)`);
    }
  }

  /** Wait (wall time; menus freeze the sim's clock) until `test` holds for the live state. */
  async until(test, ms = 6000) {
    const t0 = Date.now();
    for (;;) {
      const n = await this.h.S();
      if (n && test(n)) return n;
      if (Date.now() - t0 > ms) return n;
      await this.h.page.waitForTimeout(250);
    }
  }

  /**
   * The crafting screen as a person uses it: {craft} opens it, the row for the step's item is found by its
   * name, its Make button is clicked as often as the step asks ("Make 4 Planks" and "Plank ×2": twice),
   * the screen is closed. When the row is not ready its status line ("You need 2 more Plank Fibre", "Needs
   * a Workbench nearby") is logged as what stopped it.
   */
  async craft(s, step) {
    const { h } = this;
    await h.keys.release();
    const io = {
      menu: async () => (await h.S())?.o?.menu ?? "",
      open: async () => {
        await this.press("KeyC");
        await this.until((n) => n.o?.menu === "craft", 4000);
        if (!this.seen.menu.has("craft-shot")) {
          this.seen.menu.add("craft-shot");
          await h.shot("craft_menu", `${step.name} x${step.count}: ${await this.text()}`, { raw: true });
        }
      },
      settle: () => h.page.waitForTimeout(400),
      rows: () => h.page.evaluate(() => [...document.querySelectorAll(".gx-ow-recipe")].map((row) => {
        const nm = row.querySelector(".gx-shop-name");
        const small = nm?.querySelector("small");
        const btns = [...row.querySelectorAll("button.gx-ow-mk")];
        return {
          name: (nm?.childNodes[0]?.textContent ?? "").trim(),
          per: small ? Number(small.textContent.replace(/[^0-9]/g, "")) || 1 : 1,
          ready: row.classList.contains("is-ready"),
          status: row.querySelector(".gx-ow-rstatus")?.textContent?.trim() ?? "",
          five: btns[1]?.getAttribute("aria-disabled") === "false",
        };
      })),
      make: async (row, five) => {
        const label = `Make ${five ? 5 : 1} ${row.name}`;
        const before = (await h.S())?.inv?.[step.item] ?? 0;
        try {
          await h.page.locator(`.gx-ow-recipe button[aria-label=${JSON.stringify(label)}]`).first().click({ timeout: 8000 });
        } catch (e) {
          h.log({ kind: "craft-click-failed", label, why: e.message.slice(0, 160) });
          return false;
        }
        await this.until((n) => (n.inv?.[step.item] ?? 0) > before, 8000);
        return true;
      },
      have: async (id) => (await h.S())?.inv?.[id] ?? 0,
      close: async () => {
        if ((await h.S())?.o?.menu) await this.press("Escape");
        await this.until((n) => !n.o?.menu, 3000);
      },
      log: (r) => h.log({ ...r, tick: s.tick }),
    };
    const r = await craftWith(io, step);
    this.svResult(s, r.made > 0, `crafting ${step.name}: ${r.why || "made none"}`);
    await h.waitTicks(6);
  }

  /**
   * Build mode as a person uses it: {build}, the block picked on the hotbar, the mouse moved over a cell
   * next to the player while the status line is read ("Place the Torch" / "Can't place here: ..."), a click
   * where it says yes, a few steps aside when nothing in reach takes it (a road, a doorway), {build} again
   * to leave. Torches and fires placed are remembered as places to warm up at.
   */
  async build(s, tgt, step) {
    const { h } = this;
    await h.keys.release();
    const info = await this.specInfo();
    const io = {
      build: async () => (await h.S())?.o?.build ?? null,
      enter: async () => {
        await this.press("KeyB");
        await this.until((n) => !!n.o?.build, 4000);
      },
      select: async (item, name) => {
        await h.page.locator(`.gx-ow-hot[aria-label^=${JSON.stringify(`${name},`)}]`).first().click({ timeout: 5000 }).catch(() => {});
        await this.until((n) => n.o?.build?.item === item, 3000);
        if (!this.seen.menu.has("build-shot")) {
          this.seen.menu.add("build-shot");
          await h.shot("build_mode", `${name}: ${s.guide?.text}`);
        }
      },
      aim: async (cell) => {
        const n = (await h.S()) ?? s;
        await this.aim(n, { x: cell.x + 0.5, y: cell.y + 0.5 });
        await h.waitTicks(3);
      },
      click: async () => {
        await h.page.mouse.down();
        await h.waitTicks(4);
        await h.page.mouse.up();
        await h.waitTicks(6);
      },
      have: async (id) => (await h.S())?.inv?.[id] ?? 0,
      player: async () => {
        const n = (await h.S()) ?? s;
        return { x: n.x, y: n.y };
      },
      move: async (dx, dy) => {
        const n = (await h.S()) ?? s;
        await h.keys.hold(this.dirKeys(n, dx, dy));
        await h.waitTicks(Math.round((Math.hypot(dx, dy) / 4) * 60));
        await h.keys.release();
        await h.waitTicks(4);
      },
      leave: async () => {
        if ((await h.S())?.o?.build) await this.press("KeyB");
        await this.until((n) => !n.o?.build, 3000);
      },
      log: (r) => h.log({ ...r, tick: s.tick }),
    };
    const r = await placeWith(io, step, tgt && tgt.area === s.area ? tgt : null);
    if (info.blocks.some((b) => b.kind === "light" && b.item === step.item)) for (const c of r.cells) this.lights.push({ ...c, area: s.area });
    this.svResult(s, r.placed > 0, `placing ${step.name}: ${r.why || "placed none"}`);
    await h.waitTicks(6);
  }

  /**
   * Needs as a person sees them on the HUD (the Food and Warmth bars, red below a third): eat from the food
   * row's Eat button; when cold, stand by a light placed earlier, else place a carried torch and stand by
   * it, else walk to the nearest light remembered. Returns true when it acted this slice.
   */
  async tend(s) {
    const { h } = this;
    const hud = await h.page.evaluate(() => {
      const bars = {};
      for (const m of document.querySelectorAll(".gx-ow-wild [role=meter]")) bars[m.getAttribute("aria-label")] = Number(m.getAttribute("aria-valuenow")) / 100;
      return { bars, eat: [...document.querySelectorAll(".gx-fl-eat")].map((b) => b.getAttribute("aria-label") || "") };
    });
    // The bars when the HUD shows them (hidden under a card: the same numbers from the state).
    const hunger = hud.bars.Food ?? s.o.needs.hunger, warmth = hud.bars.Warmth ?? s.o.needs.warmth;
    const want = needAction({ hunger, warmth, foods: hud.eat.length, warming: this.warming });
    if (!want) {
      this.warming = false;
      return false;
    }
    if (want === "eat") {
      await h.keys.release();
      h.log({ kind: "need", what: "eat", button: hud.eat[0], hunger, tick: s.tick });
      await h.page.locator(".gx-fl-eat").first().click({ timeout: 5000 }).catch(() => {});
      await h.waitTicks(10);
      if (!this.seen.menu.has("eat-shot")) {
        this.seen.menu.add("eat-shot");
        await h.shot("eat", hud.eat[0]);
      }
      return true;
    }
    if (!this.warming) h.log({ kind: "need", what: "cold", warmth, tick: s.tick });
    this.warming = true;
    const here = this.lights.filter((l) => l.area === s.area);
    if (nearestLight(here, s.x, s.y, 4)) {
      await h.keys.release();
      await h.waitTicks(30);
      return true;
    }
    const info = await this.specInfo();
    const light = carriedLight(info.items, info.blocks, s.inv);
    if (light) {
      await this.build(s, null, { verb: "place", item: light.item, name: light.name, count: 1 });
      return true;
    }
    // None in the bag: make one on the crafting screen if a light can be made here (at most once a minute).
    if (!this.lightTry || s.tick - this.lightTry > 3600) {
      this.lightTry = s.tick;
      for (const l of lightItems(info.items, info.blocks)) {
        await this.craft(s, { verb: "craft", item: l.item, name: l.name, count: 1 });
        if (((await h.S())?.inv?.[l.item] ?? 0) > 0) {
          h.log({ kind: "need", what: `cold: made a ${l.name} to stand by`, tick: s.tick });
          return true;
        }
      }
    }
    const far = nearestLight(here, s.x, s.y, 30);
    if (far && warmth < WARM_ENOUGH) {
      await this.walk(s, { area: s.area, x: far.x + 0.5, y: far.y + 0.5 });
      return true;
    }
    if (!this.coldNoted) {
      this.coldNoted = true;
      h.log({ kind: "need", what: "cold, nothing to warm up by (no torch in the bag, no light placed nearby)", warmth, tick: s.tick });
    }
    this.warming = false;
    return false;
  }

  /** Aim the mouse at a world point (open worlds and twin-stick games aim with it). */
  async aim(s, p) {
    await this.face(s, p);
    const sp = await this.h.page.evaluate(project, [p.x, p.y]);
    if (sp && sp.visible) await this.h.page.mouse.move(sp.x, sp.y);
  }

  async fight(s, foe) {
    const { h } = this;
    // A foe whose health does not move for a while cannot be hit from here (out of reach, invulnerable
    // for now): leave it be for half a minute and get on with the step.
    const f = this.fighting;
    if (!f || f.id !== foe.id || f.hp !== foe.hp) this.fighting = { id: foe.id, hp: foe.hp, since: s.tick };
    else if ((s.tick - f.since) / 60 > 8) {
      this.ignored.set(foe.id, s.tick + 30 * 60);
      h.log({ kind: "gave-up-foe", foe: foe.ref, id: foe.id, d: foe.d, tick: s.tick });
      this.fighting = null;
    }
    await this.aim(s, foe);
    const dx = foe.x - s.x, dy = foe.y - s.y;
    let keys;
    if (s.view === "side") keys = [dx > 0 ? "KeyD" : "KeyA"];
    else keys = this.dirKeys(s, dx, dy);
    // Close in, face it, swing (a telegraph aimed at the player is stepped out of first: threat/evade).
    const melee = foe.d > 1.4;
    await h.keys.hold(melee ? keys : []);
    if (s.view === "side" && foe.d < 1.6 && Math.abs(dy) < 1) await h.keys.hold([dx > 0 ? "KeyD" : "KeyA"]);
    await h.keys.tap("KeyJ", 3);
    await h.waitTicks(8);
    await h.keys.release();
    if (s.view === "side" && Math.abs(dy) > 1.5 && dy < 0) {
      await h.keys.tap("Space", 12);
    }
  }

  async sideMove(s, goal) {
    const { h } = this;
    // Plan over standing spots (nav.mjs routeSide) and steer at the next spot; a jump move is taken off
    // from its own spot. Without a plan the heuristics below steer at the goal itself.
    const key = `${s.area}:${Math.round(goal.x)}:${Math.round(goal.y)}`;
    if (this.sideFor !== key || (this.sideAge = (this.sideAge ?? 0) + 1) > 10) {
      const reach = await h.page.evaluate(() => {
        const p = document.querySelector("[data-gen-player]").__genPlayer.spec.player;
        return { speed: p.speed, jump: p.jump };
      });
      this.sidePlan = await h.page.evaluate(routeSide, [{ x: goal.x, y: goal.y }, sideReach({ speed: reach.speed, jump: reach.jump }, s.abilities)]);
      this.sideFor = key;
      this.sideAge = 0;
    }
    let tgt = goal;
    let planJump = null;
    const moves = this.sidePlan?.moves;
    if (moves?.length) {
      const fx = Math.floor(s.x), ff = Math.round(s.y);
      let i = moves.findIndex((m) => m.x === fx && Math.abs(m.f - ff) <= 1);
      if (i >= 0) moves.splice(0, i + 1);
      const next = moves[0];
      if (next) {
        tgt = { x: next.x + 0.5, y: next.f };
        if (next.how === "jump" && Math.abs(next.x + 0.5 - s.x) > 1) planJump = next;
      }
    }
    const dx = tgt.x - s.x, dy = tgt.y - s.y;
    const dir = Math.abs(dx) < 0.4 ? 0 : dx > 0 ? 1 : -1;
    const pr = await h.page.evaluate(sideProbe, [dir || s.facing || 1]);
    if (!pr) return h.waitTicks(SLICE);
    const keys = dir ? [dir > 0 ? "KeyD" : "KeyA"] : [];
    // Climb a ladder toward a target above or below.
    if (pr.ladder && Math.abs(dy) > 1.5 && Math.abs(dx) < 2) keys.push(dy < 0 ? "KeyW" : "KeyS");
    let jump = 0;
    if (planJump && pr.grounded) jump = Math.min(26, 12 + Math.max(0, Math.round(s.y) - planJump.f) * 4);
    else if (pr.grounded) {
      if (pr.wallAhead && pr.wallH > 0) jump = Math.min(24, 8 + pr.wallH * 4);
      else if (pr.gap > 0 || pr.hazardAhead) jump = 22;
      else if (dy < -1.5 && Math.abs(dx) < 4) jump = 22;
      else if (this.sideStuck >= 2) jump = 22;
    } else if (pr.wallAhead && pr.vy > 0 && s.abilities.includes("wall_jump")) {
      // Sliding down a wall: jump off it, and steer back into the wall to climb.
      jump = 14;
    } else if (!pr.grounded && pr.vy > 0 && pr.gap > 2 && s.abilities.includes("double_jump") && !this.doubled) {
      jump = 12;
      this.doubled = true;
    }
    if (pr.grounded) this.doubled = false;
    // A long gap: dash in the air, as the dash ability is for.
    if (!pr.grounded && pr.gap > 3 && s.abilities.includes("dash") && !this.dashed) {
      this.dashed = true;
      await h.keys.hold([...keys, "ShiftLeft"]);
      await h.waitTicks(4);
    }
    if (pr.grounded) this.dashed = false;
    // Stuck in place while pushing: count it, the next slice jumps.
    if (Math.abs(pr.x - (this.lastSideX ?? 1e9)) < 0.1 && dir) this.sideStuck = (this.sideStuck ?? 0) + 1;
    else this.sideStuck = 0;
    this.lastSideX = pr.x;
    if (jump) {
      await h.keys.hold([...keys, "Space"]);
      await h.waitTicks(jump);
      await h.keys.hold(keys);
      await h.waitTicks(Math.max(4, SLICE - jump));
    } else {
      await h.keys.hold(keys);
      await h.waitTicks(SLICE);
    }
  }

  async drive(s, tgt) {
    const { h } = this;
    if (!tgt) return this.wander(s);
    const x = s.o.vx ?? s.x, y = s.o.vy ?? s.y;
    const key = `${Math.round(tgt.x / 8)}:${Math.round(tgt.y / 8)}`;
    if (!this.droute || this.drouteFor !== key || this.drouteAge++ > 40) {
      this.droute = await h.page.evaluate(roadRoute, [{ x, y }, { x: tgt.x, y: tgt.y }]);
      this.drouteFor = key;
      this.drouteAge = 0;
    }
    const d = Math.hypot(tgt.x - x, tgt.y - y);
    const speed = Math.abs(s.o.vehicle.speed);
    // Get off near a target that needs feet (a person, a creature, a thing to use; the how line says walk,
    // feed, talk or press interact): brake to a stop, then the exit key (interact, through the game's
    // bindings). A Woolwind pass sat mounted 7 to 16 tiles from a sheep to tame for 80 s under the old
    // rule, which also waited for the speed to drop on its own.
    this.approach ??= new Approach();
    const stalled = this.approach.stalled(`${Math.round(tgt.x / 4)}:${Math.round(tgt.y / 4)}`, d, s.tick);
    if (!tgt.escape && dismountNow({ dist: d, feet: needsFeet(s.guide, tgt), stalled })) {
      for (let k = 0; k < 8; k++) {
        const n = await h.S();
        if (!n?.o?.vehicle || Math.abs(n.o.vehicle.speed) < 1.2) break;
        await h.keys.hold(["KeyS"]);
        await h.waitTicks(6);
      }
      await h.keys.release();
      // The game's own Get out key (keys.mjs "@exit": the exit row of the bindings, else interact).
      await h.keys.tap("@exit", 3);
      await h.waitTicks(15);
      const n = await h.S();
      h.log({ kind: n?.o?.vehicle ? "dismount-failed" : "dismount", at: [+x.toFixed(1), +y.toFixed(1)], dist: +d.toFixed(1), step: s.guide?.text ?? "", tick: s.tick });
      // Once off for this target, walk the rest: never fetch a ride for it again. Without this a stall
      // dismount 14.6 tiles from Granny Wren was followed by a ride fetch (the route left was over
      // RIDE_OVER) and 76 mount/dismount pairs in Woolwind's live3 run.
      if (!n?.o?.vehicle) {
        this.noRideFor = `${Math.round(tgt.x / 4)}:${Math.round(tgt.y / 4)}`;
        this.fetchRide = null;
      }
      return;
    }
    // Route-following with proportional steering and slowing before turns (live/travel.mjs steerPlan).
    const plan = steerPlan({ x, y, dir: s.o.vdir ?? 0, speed: s.o.vehicle.speed, maxSpeed: s.o.vehicle.maxSpeed }, this.droute, 12);
    for (const ph of plan.phases) {
      await h.keys.hold(ph.keys);
      await h.waitTicks(ph.ticks);
    }
    const da = plan.err;
    // Against a wall: reverse and re-route.
    if (this.lastV && Math.hypot(this.lastV.x - x, this.lastV.y - y) < 0.3) this.vStuck = (this.vStuck ?? 0) + 1;
    else this.vStuck = 0;
    this.lastV = { x, y };
    if (this.vStuck >= 4) {
      await h.keys.hold(["KeyS", da > 0 ? "KeyA" : "KeyD"]);
      await h.waitTicks(40);
      this.vStuck = 0;
      this.droute = null;
    }
  }

  // ------------------------------------------------------------ stuck
  async checkStuck(s) {
    const { h } = this;
    if (!s || s.mode !== "playing") {
      if (s) this.progress.tick = s.tick;
      return;
    }
    const q = s.quests.filter((x) => x.state === "active").map((x) => `${x.id}#${x.stage}:${x.progress}`).join(",");
    const done = s.quests.filter((x) => x.state === "done").length;
    // A boss losing health or a wave going down is progress too.
    const sig = `${norm(s.guide?.text)}|${q}|${done}|${s.area}|${s.o?.vehicle ? 1 : 0}|${s.boss ? `${s.boss.phase}:${Math.round(s.boss.hp / Math.max(1, s.boss.maxHp) * 10)}` : ""}|${s.wave ? `${s.wave.n}:${s.wave.remaining}` : ""}|${s.stats?.kills ?? 0}`;
    const t = s.guide?.t;
    const px = s.o?.vx ?? s.x, py = s.o?.vy ?? s.y;
    const dist = t && t.area === s.area ? Math.hypot(t.x - px, t.y - py) : Infinity;
    const P = this.progress;
    if (sig !== P.sig) {
      if (P.sig && P.episodes) h.log({ kind: "unstuck", after: P.tried, tick: s.tick });
      Object.assign(P, { sig, tick: s.tick, best: dist, episodes: 0, tried: [] });
      this.interactTries = 0;
      return;
    }
    if (dist < P.best - 1.5) {
      P.best = dist;
      P.tick = s.tick;
      return;
    }
    if ((s.tick - P.tick) / 60 < h.opts.stuckSec) return;
    P.episodes++;
    P.tick = s.tick;
    const tried = ["follow the guide marker", ...(P.tried.length ? P.tried : [])];
    const info = {
      area: s.area, region: s.o?.region, pos: [+(px ?? 0).toFixed(1), +(py ?? 0).toFixed(1)], guide: s.guide?.text, how: s.guide?.how, why: s.guide?.why,
      target: t, dist: Number.isFinite(dist) ? +dist.toFixed(1) : null, quests: s.quests.filter((x) => x.state === "active").map((x) => `${x.id}#${x.stage} ${x.instruction} (${x.progress}/${x.goal})`),
      noRoute: !!this.noRoute, tried, episode: P.episodes, sim: h.simSec(s), vehicle: s.o?.vehicle?.name ?? "", recent: this.recent ?? [],
    };
    const file = await h.shot(`stuck_${P.episodes}`, `${s.guide?.text ?? "(no guide)"} | ${dist === Infinity ? "no marker here" : `${info.dist} tiles from the marker`}${this.noRoute ? " | no walkable way to the marker" : ""}`);
    h.run.stuck.push({ ...info, shot: file, tick: s.tick });
    h.log({ kind: "stuck", ...info, shot: file, tick: s.tick });
    if (P.episodes === 1) {
      // Simple recovery: jump, back off, re-path.
      P.tried.push("jump", "back off", "re-path");
      await h.keys.release();
      await h.keys.tap(s.open ? "KeyG" : "Space", 15);
      if (s.view === "side") await h.keys.hold([s.facing > 0 ? "KeyA" : "KeyD"]);
      else await h.keys.hold(t ? this.dirKeys(s, px - t.x, py - t.y) : ["KeyS"]);
      await h.waitTicks(40);
      await h.keys.hold(s.view === "side" ? [] : this.dirKeys(s, Math.random() - 0.5, Math.random() - 0.5));
      await h.waitTicks(30);
      await h.keys.release();
      this.route = null;
      if (this.walker) this.walker.route = null;
      this.droute = null;
      return;
    }
    if (h.opts.mode === "tour") return this.jump(s, info);
    if (P.episodes >= 3) {
      h.record("gave_up", `stuck at "${s.guide?.text}" after ${P.episodes} tries; --mode tour jumps ahead`, "", s);
      this.ended = true;
      h.run.gaveUp = info;
    } else {
      P.tried.push("wander and come back");
      for (let i = 0; i < 4; i++) await this.wander(s);
      this.route = null;
      if (this.walker) this.walker.route = null;
    }
  }

  /** Tour mode: move on by injection, logged as an injected jump. */
  async jump(s, info) {
    const { h } = this;
    const t = s.guide?.t;
    const px = s.o?.vx ?? s.x, py = s.o?.vy ?? s.y;
    let what;
    let inj;
    if (t && t.area === s.area && Math.hypot(t.x - px, t.y - py) > 2.5 && this.progress.episodes === 2) {
      // First jump: carry the player to the marker (as if they had found the way).
      inj = { pos: { x: t.x, y: t.y + (s.view === "side" ? -0.1 : 0.9) } };
      what = `moved to the marker (${t.label}) at ${t.x.toFixed(1)},${t.y.toFixed(1)}`;
    } else {
      // Then: finish the step the guide is on.
      const q = s.quests.find((x) => x.state === "active" && x.main) ?? s.quests.find((x) => x.state === "active");
      if (!q) {
        inj = { clearEnemies: true };
        what = "cleared the enemies (no active quest)";
      } else {
        const n = await h.page.evaluate((id) => document.querySelector("[data-gen-player]").__genPlayer.spec.quests.find((x) => x.id === id)?.stages.length ?? 0, q.id);
        const next = q.stage + 1 >= n ? -1 : q.stage + 1;
        inj = { quests: { [q.id]: next } };
        what = `advanced ${q.id} from stage ${q.stage} to ${next === -1 ? "done" : next} ("${q.instruction}")`;
      }
    }
    await h.keys.release();
    await h.inject(inj);
    h.run.injected.push({ tick: s.tick, sim: h.simSec(s), what, stuckAt: info.guide });
    h.log({ kind: "injected", what, inj, tick: s.tick });
    await h.waitTicks(20);
    await h.shot("injected_jump", what);
    this.route = null;
    if (this.walker) this.walker.route = null;
    this.droute = null;
    if (this.progress.episodes > 6) this.progress.episodes = 1;
  }
}
