/**
 * Browser-side render harness. Bundled by render.mjs and loaded in headless
 * Chromium, or opened by hand via index.html to listen.
 *
 * Every render goes through the real engine (WebAudioEngine) on an
 * OfflineAudioContext with a scripted clock, so what is measured is what the
 * game plays, master bus included.
 */
import { MUSIC_MOODS, SFX_KITS, type GameSpec, type MusicMood, type SfxKit, type SimEvent, type SimState } from "@gen/spec";
import { WebAudioEngine } from "../src/audio/engine";
import { SOUND_NAMES, type SoundName, type SoundParams } from "../src/audio/sfx/sounds";
import { testSpec, testState } from "../src/audio/testkit";

const specWith = (kit: SfxKit, seed?: number): GameSpec => testSpec({ kit, seed });
const fakeState = (over: Partial<SimState>): SimState => testState(over);

const SR = 44100;

function offline(seconds: number): { ctx: OfflineAudioContext; clock: { t: number } } {
  return { ctx: new OfflineAudioContext(2, Math.ceil(seconds * SR), SR), clock: { t: 0 } };
}

function engineOn(spec: GameSpec, ctx: OfflineAudioContext, clock: { t: number }) {
  return new WebAudioEngine(spec, { context: ctx, clock: () => clock.t, timer: false });
}

function encode(buf: AudioBuffer): { sampleRate: number; channels: string[] } {
  const channels: string[] = [];
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const bytes = new Uint8Array(buf.getChannelData(c).slice().buffer);
    let s = "";
    for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    channels.push(btoa(s));
  }
  return { sampleRate: buf.sampleRate, channels };
}

/** Step the scripted clock, pumping the scheduler as the real timer would. */
function run(engine: WebAudioEngine, clock: { t: number }, from: number, to: number, step = 0.05) {
  for (let t = from; t < to; t += step) {
    clock.t = t;
    engine.pump();
  }
}

async function renderMood(mood: MusicMood, seconds: number, seed?: number) {
  const { ctx, clock } = offline(seconds);
  const engine = engineOn(specWith("soft", seed), ctx, clock);
  engine.music.setMood(mood, 0);
  run(engine, clock, 0, seconds);
  return encode(await ctx.startRendering());
}

interface Cue { sound: SoundName; at: number; params?: SoundParams; pan?: number }

async function renderCues(kit: SfxKit, cues: Cue[], seconds: number) {
  const { ctx, clock } = offline(seconds);
  const engine = engineOn(specWith(kit), ctx, clock);
  for (const c of cues) engine.sfx.play({ sound: c.sound, priority: 5, vol: 1, pan: c.pan ?? 0, params: { key: 60, ...c.params } }, c.at);
  return encode(await ctx.startRendering());
}

/** One file per kit: every sound in turn, 1.6 s apart (long ones get more room). */
function tourCues(): { cues: Cue[]; seconds: number } {
  const long = new Set<SoundName>(["boss_intro", "boss_defeat", "win", "lose", "player_death", "ability", "checkpoint", "banner", "quest_done", "levelup"]);
  let t = 0.1;
  const cues: Cue[] = [];
  for (const s of SOUND_NAMES) {
    cues.push({ sound: s, at: t, params: { element: "none", strength: 0.6 } });
    t += long.has(s) ? 3 : 1.2;
  }
  return { cues, seconds: t + 1 };
}

async function renderTour(kit: SfxKit) {
  const { cues, seconds } = tourCues();
  return { ...(await renderCues(kit, cues, seconds)), cues };
}

/** Per-sound stats computed in the page so 300 renders do not cross the bridge. */
async function soundStats(kit: SfxKit) {
  const out: Record<string, { peak: number; rms: number; nan: boolean; audible: number }> = {};
  for (const s of SOUND_NAMES) {
    const { ctx, clock } = offline(4);
    const engine = engineOn(specWith(kit), ctx, clock);
    engine.sfx.play({ sound: s, priority: 5, vol: 1, pan: 0, params: { key: 60, strength: 0.6 } }, 0.05);
    const buf = await ctx.startRendering();
    let peak = 0, sum = 0, nan = false, last = 0;
    const d = buf.getChannelData(0), e = buf.getChannelData(1);
    for (let i = 0; i < d.length; i++) {
      const v = Math.max(Math.abs(d[i]!), Math.abs(e[i]!));
      if (!Number.isFinite(d[i]!) || !Number.isFinite(e[i]!)) nan = true;
      if (v > peak) peak = v;
      if (v > 0.003) last = i;
      sum += d[i]! * d[i]! + e[i]! * e[i]!;
    }
    // RMS over the audible part only, so short and long sounds compare fairly.
    const n = Math.max(1, last - Math.floor(0.05 * SR));
    out[s] = { peak, rms: Math.sqrt(sum / (2 * n)), nan, audible: last / SR - 0.05 };
  }
  return out;
}

/** A burst of combat: many hits, kills, explosions and coins within a second. */
async function renderCrowd(kit: SfxKit) {
  const seconds = 4;
  const { ctx, clock } = offline(seconds);
  const engine = engineOn(specWith(kit), ctx, clock);
  const state = fakeState({});
  let id = 100;
  for (let f = 0; f < 60; f++) {
    clock.t = 0.1 + f / 60;
    const events: SimEvent[] = [];
    for (let k = 0; k < 4; k++) {
      const x = 10 + ((f * 7 + k * 13) % 20) - 10;
      events.push({ t: "hit", target: id++, source: 1, dmg: 20, x, y: 5, crit: k === 0, element: ["fire", "ice", "electric", "none"][k]!, killed: k === 1 });
    }
    if (f % 6 === 0) events.push({ t: "explosion", x: 12, y: 5, r: 3, element: "fire" });
    if (f % 3 === 0) events.push({ t: "pickup", item: "glim", n: 1, x: 10, y: 5 });
    if (f % 10 === 0) events.push({ t: "player_hurt", dmg: 10, x: 10, y: 5 });
    state.tick = f;
    engine.handle(events, state);
  }
  run(engine, clock, 1.2, seconds);
  return encode(await ctx.startRendering());
}

/**
 * Whole-engine scenario through handle(): title music, start, explore, a fight
 * (combat cross-fade), dialogue duck, low health heartbeat, boss, then a win.
 */
async function renderScenario() {
  const seconds = 60;
  const { ctx, clock } = offline(seconds);
  const spec = specWith("soft");
  const engine = engineOn(spec, ctx, clock);
  const state = fakeState({ mode: "title" });
  const timeline: [number, string][] = [];
  const mark = (t: number, what: string) => timeline.push([t, what]);
  for (let tick = 0; tick < seconds * 60; tick++) {
    const t = tick / 60;
    clock.t = t;
    state.tick = tick;
    const events: SimEvent[] = [];
    const at = (s: number) => tick === Math.round(s * 60);
    if (at(6)) { state.mode = "playing"; mark(t, "start: explore"); }
    if (at(14)) { setEnemies(state, 3); mark(t, "enemies engage: combat"); }
    if (t > 14 && t < 22 && tick % 20 === 0) events.push({ t: "hit", target: 50, source: 1, dmg: 12, x: 12, y: 5, crit: false, element: "none", killed: false });
    if (at(22)) { setEnemies(state, 0); events.push({ t: "hit", target: 50, source: 1, dmg: 30, x: 12, y: 5, crit: true, element: "none", killed: true }); mark(t, "fight over"); }
    // Pause menu: the shell stops stepping the sim; only the timer pumps. Menu sounds still play.
    if (at(24)) { engine.ui("pause"); engine.setPaused(true); mark(t, "paused"); }
    if (at(25.5)) engine.ui("ui_move");
    if (at(26.5)) engine.ui("ui_select");
    if (at(27)) { engine.setPaused(false); mark(t, "resumed"); }
    if (t >= 24 && t < 27) { engine.pump(); continue; }
    if (at(30)) { state.mode = "dialogue"; state.dialogue = { id: "d", who: "npc", name: "N", text: "hi", emote: "neutral", choices: [] }; events.push({ t: "dialogue", state: "open", id: "d" }); mark(t, "dialogue (duck)"); }
    if (at(30) || (t > 30 && t < 34 && tick % 4 === 0)) engine.ui("blip");
    if (at(34)) { state.mode = "playing"; state.dialogue = null; events.push({ t: "dialogue", state: "close", id: "d" }); }
    if (at(36)) { state.player.hp = 20; mark(t, "low health"); }
    if (at(42)) { state.player.hp = 100; state.boss = { ref: "b", name: "B", title: "", hp: 100, maxHp: 100, phase: 0, phases: 2 }; events.push({ t: "boss", ref: "b", state: "intro", phase: 0, bark: "" }); mark(t, "boss"); }
    if (at(52)) { state.boss = null; events.push({ t: "boss", ref: "b", state: "defeated", phase: 1, bark: "" }); }
    if (at(54)) { state.mode = "won"; events.push({ t: "end", result: "won", text: "" }); mark(t, "win"); }
    engine.handle(events, state);
  }
  return { ...encode(await ctx.startRendering()), timeline };
}

function setEnemies(state: SimState, n: number) {
  const player = state.entities[0]!;
  (state as { entities: SimState["entities"] }).entities = [player, ...Array.from({ length: n }, (_, i) => ({
    ...player, id: 50 + i, kind: "enemy" as const, ref: "mill_rat", x: player.x + 3 + i, flags: 1 << 9, anim: "attack" as const,
  }))];
}

/* ------------------------------------------------------------ live preview */

let live: WebAudioEngine | null = null;
function liveEngine(kit: SfxKit): WebAudioEngine {
  if (!live) live = new WebAudioEngine(specWith(kit));
  live.sfx.setKit(kit);
  void live.resume();
  return live;
}

const api = {
  moods: Object.keys(MUSIC_MOODS) as MusicMood[],
  kits: Object.keys(SFX_KITS) as SfxKit[],
  sounds: SOUND_NAMES,
  renderMood, renderTour, renderCrowd, renderScenario, soundStats,
  /** For ad-hoc debugging from page.evaluate. */
  internals: { WebAudioEngine, specWith, fakeState, offline, encode },
  playMood(mood: MusicMood) { liveEngine("soft").music.setMood(mood, live!.ctx.currentTime); },
  playSound(kit: SfxKit, sound: SoundName) {
    const e = liveEngine(kit);
    e.sfx.play({ sound, priority: 5, vol: 1, pan: 0, params: { key: e.music.tonic, strength: 0.6 } }, e.ctx.currentTime);
  },
};
(globalThis as unknown as { audioHarness: typeof api }).audioHarness = api;
