/**
 * Injection hooks for verification: put the game into a specific situation
 * directly (no intermediate rewards or dialogue run).
 */
import type { Injection } from "@gen/spec";
import type { Entity } from "./entity";
import type { Game } from "./game";
import { loadArea, memory, spawnFrom } from "./area";
import { startFight, enterPhase } from "./boss/machine";
import { bossDef } from "./boss/helpers";
import { grantAbility, refreshQuickItem } from "./logic/items";
import { initQuests, syncQuestViews, updateQuests } from "./logic/quests";
import { setFlagValue, setVar } from "./logic";
import { enteredRegion } from "./modes";

export function doInject(g: Game, inj: Injection): void {
  const d = g.d;
  const s = d.state;
  if (inj.area && inj.area !== g.area.id) {
    if (!g.world.areas[inj.area]) throw new Error(`inject: unknown area "${inj.area}"`);
    loadArea(g, inj.area, inj.anchor ?? "", inj.pos ?? null);
    d.exitGuard = true;
    if (s.mode === "playing") enteredRegion(g, g.area.regionId);
  } else if (inj.anchor || inj.pos) {
    const pt = inj.pos ?? g.area.anchors[inj.anchor!];
    if (!pt) throw new Error(`inject: unknown anchor "${inj.anchor}"`);
    g.player.x = pt.x;
    g.player.y = pt.y;
    g.player.vx = g.player.vy = 0;
    d.pl.safeX = pt.x;
    d.pl.safeY = pt.y;
    d.exitGuard = true;
  }
  if (inj.godMode !== undefined) d.pl.godMode = inj.godMode;
  if (inj.flags) for (const k in inj.flags) setFlagValue(g, k, inj.flags[k]!);
  if (inj.vars) for (const k in inj.vars) setVar(g, k, inj.vars[k]!);
  if (inj.items) {
    const inv = s.player.inventory;
    for (const k in inj.items) {
      if (inj.items[k]! > 0) inv[k] = inj.items[k]!;
      else delete inv[k];
    }
    refreshQuickItem(g);
  }
  if (inj.abilities) for (const a of inj.abilities) grantAbility(g, a);
  if (inj.quests) {
    initQuests(g);
    for (const id in inj.quests) {
      const q = d.quests.find((x) => x.id === id);
      const qd = g.spec.quests.find((x) => x.id === id);
      if (!q || !qd) continue;
      const stage = inj.quests[id]!;
      if (stage < 0 || stage >= qd.stages.length) {
        q.state = "done";
        q.stage = qd.stages.length - 1;
      } else {
        q.state = "active";
        q.stage = stage;
        q.timer = 0;
        q.progress = 0;
        q.base = 0;
      }
    }
    updateQuests(g);
    syncQuestViews(g);
  }
  if (inj.hpPct !== undefined) {
    const p = g.player;
    p.hp = Math.max(1, Math.round((p.maxHp * inj.hpPct) / 100));
    s.player.hp = p.hp;
  }
  if (inj.clearEnemies) {
    const mem = memory(g, g.area.id);
    for (const e of s.entities as Entity[]) {
      if (e.kind !== "enemy" || !e.alive) continue;
      if (e.uid) mem.gone.push(e.uid);
      g.remove(e);
    }
    for (const sp of g.area.spawns) if (sp.kind === "enemy" && !mem.gone.includes(sp.uid)) mem.gone.push(sp.uid);
  }
  if (inj.bossPhase) {
    let b = (s.entities as Entity[]).find((e) => e.kind === "boss" && e.ref === inj.bossPhase!.ref && e.alive);
    // A boss held back until the waves are done (#68): the injected situation is the one after the last wave.
    const held = b ? undefined : g.area.spawns.find((sp) => sp.kind === "boss" && sp.ref === inj.bossPhase!.ref && sp.dormant);
    if (held) {
      (memory(g, g.area.id).objs.waves ??= {}).done = true;
      b = spawnFrom(g, held, true) ?? undefined;
    }
    if (!b) throw new Error(`inject: boss "${inj.bossPhase.ref}" not in the current area`);
    const def = bossDef(g, b);
    const n = Math.max(0, Math.min(def.phases.length - 1, inj.bossPhase.phase));
    if (b.boss!.st === "dormant") startFight(g, b);
    b.hp = n === 0 ? b.maxHp : Math.max(1, Math.floor((b.maxHp * def.phases[n - 1]!.untilHpPct) / 100));
    // A later phase begins as the fight reaches it: with the phase change (its transition, contact as
    // FEEL.bossCalm says), which also sets the phase up. Replacing it with an intro (40a4ffa5) left the
    // phase unset up: the Brass Owl's phase 2 was no longer winnable in the boss-phase check.
    if (n !== b.boss!.phase) enterPhase(g, b, n);
    if (s.boss) s.boss.hp = Math.ceil(b.hp);
  }
}
