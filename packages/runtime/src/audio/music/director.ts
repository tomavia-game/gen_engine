import { MUSIC_MOODS, type GameSpec, type MusicMood, type SimEvent, type SimState, Flag } from "@gen/spec";

export const COMBAT_RADIUS = 10;
export const COMBAT_HOLD = 5;
export const ENGAGE_WINDOW = 3;
export const CROWD = 3;

const ENGAGED_ANIMS = new Set(["attack", "tell", "cast"]);

export const isMood = (s: string): s is MusicMood => Object.prototype.hasOwnProperty.call(MUSIC_MOODS, s);

export class MoodDirector {
  private lastFight = -Infinity;
  private lastEngage = -Infinity;
  inCombat = false;

  constructor(private spec: GameSpec) {}

  update(state: SimState, events: readonly SimEvent[], now: number): MusicMood | null {
    const music = this.spec.look.music;
    const playerId = state.player.entity;
    for (const e of events) {
      if (e.t === "player_hurt") this.lastEngage = now;
      else if (e.t === "hit" && e.target !== playerId) this.lastEngage = now;
      else if (e.t === "tell") this.lastEngage = now;
    }

    if (state.mode === "title" || state.mode === "intro") { this.reset(); return music.title; }
    if (state.mode === "won") { this.reset(); return "triumphant"; }
    if (state.mode === "lost") { this.reset(); return music.title; }
    if (state.boss) { this.inCombat = false; return music.boss; }

    const fighting = this.fightingNear(state, now);
    if (fighting) this.lastFight = now;
    this.inCombat = now - this.lastFight < COMBAT_HOLD;
    if (this.inCombat) return music.combat;

    return isMood(state.music) ? state.music : music.explore;
  }

  private reset() {
    this.inCombat = false;
    this.lastFight = -Infinity;
  }

  private fightingNear(state: SimState, now: number): boolean {
    const player = state.entities.find((e) => e.id === state.player.entity);
    if (!player) return false;
    let near = 0;
    let engaged = false;
    for (const e of state.entities) {
      if (e.kind !== "enemy" && e.kind !== "boss") continue;
      if (!(e.flags & Flag.Hostile) || e.hp <= 0 || e.anim === "dead" || e.anim === "hidden") continue;
      const d = Math.hypot(e.x - player.x, e.y - player.y);
      if (d > COMBAT_RADIUS) continue;
      near++;
      if (ENGAGED_ANIMS.has(e.anim) || (e.hurtT > 0 && e.hurtT < 30)) engaged = true;
    }
    if (near === 0) return false;
    return engaged || near >= CROWD || now - this.lastEngage < ENGAGE_WINDOW;
  }
}
