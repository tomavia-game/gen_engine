import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { FIXTURES } from "@gen/spec/fixtures";
import { UI_THEMES, controlKind, controlsOf, handlingOf, type FeelView, type GameSpec } from "@gen/spec";
import { Hud } from "../src/ui";
import { Crosshair } from "../src/ui/camera/Crosshair";
import { feelCue } from "../src/feel";
import { replaceRetiredFiles } from "../src/assets/retired";
import { createDomInput, type GameInput } from "../src/input/dom";
import { readFrame } from "../src/input/camera";
import type { InputKind } from "../src/contracts";
import { MockSim, PLAYER_AT, SCENARIOS, mockAssets, scenario, type Scenario, type ScenarioSetup } from "./mocks";
import { OPEN_SCENARIOS, openScenario, openUi, type OpenScenario, type OpenSetup } from "./openMocks";
import { Scene, WorldScene } from "./Scene";
import { EXTRAS, dressSetup, withExtra, worldAssets, worldById, WORLDS, type Extra } from "./worlds";
import { memoryControls } from "./controlsMock";
import { RealSim, realGame } from "./realGames";

const q = new URLSearchParams(location.search);
const openName = (OPEN_SCENARIOS as readonly string[]).includes(q.get("state") ?? "") ? (q.get("state") as OpenScenario) : null;
const name = (SCENARIOS as readonly string[]).includes(q.get("state") ?? "") ? (q.get("state") as Scenario) : "playing";
const fixture = q.get("game") === "top" ? FIXTURES.top_lanternfox! : FIXTURES.side_emberwake!;
const theme = q.get("theme");
const kindParam = q.get("kind");
const initialKind: InputKind | undefined = kindParam === "gamepad" || kindParam === "touch" || kindParam === "keyboard" ? kindParam : undefined;

function withText<T extends ScenarioSetup>(setup: T): T {
  const title = q.get("qtitle");
  const synopsis = q.get("synopsis");
  let { spec, state } = setup;
  if (title) {
    const main = spec.quests.find((x) => x.main)?.id;
    spec = { ...spec, quests: spec.quests.map((x) => (x.id === main ? { ...x, title } : x)) };
    state = { ...state, quests: state.quests.map((x) => (x.main ? { ...x, title } : x)) };
  }
  if (synopsis) spec = { ...spec, meta: { ...spec.meta, synopsis } };
  return { ...setup, spec, state };
}

declare const __CAST__: Parameters<typeof worldAssets>[2];
const world = worldById(q.get("design"));
const extraName = (EXTRAS as readonly string[]).includes(q.get("extra") ?? "") ? (q.get("extra") as Extra) : null;

function dressed<T extends ScenarioSetup & Partial<OpenSetup>>(setup: T): T {
  if (openName) return world ? { ...setup, spec: { ...setup.spec, meta: { ...setup.spec.meta, title: world.title, tagline: world.tagline, hud: { ...setup.spec.meta.hud, kit: "made", accent: world.design.accent, design: world.design } } } } : setup;
  const own = world ? { ...setup, ...dressSetup(setup, world, name) } : setup;
  return extraName ? { ...own, ...withExtra(own, world ?? WORLDS[0]!, extraName) } : own;
}

const CROSS = ["rest", "wide", "reload", "swap", "sights"] as const;
type Cross = (typeof CROSS)[number];
const cross = (CROSS as readonly string[]).includes(q.get("cross") ?? "") ? (q.get("cross") as Cross) : null;

function withCross<T extends ScenarioSetup & Partial<OpenSetup>>(setup: T): T {
  if (!cross || !setup.state.open) return setup;
  const spec: GameSpec = { ...setup.spec, feel: { model: "tactical" } };
  const hip = handlingOf(spec)?.weapons.hip ?? 0;
  const open = setup.state.open;
  const feel: FeelView = {
    stance: "stand", sprint: false, kick: 0, rise: 0, z: 0, land: 0,
    aim: cross === "sights" ? 1 : 0,
    bloom: cross === "wide" ? hip + 6 : cross === "sights" ? hip * 0.25 : hip,
    draw: cross === "swap" ? 0.4 : 1,
  };
  const arsenal = open.arsenal ? { ...open.arsenal, reload: cross === "reload" ? 0.45 : 1 } : open.arsenal;
  return { ...setup, spec, state: { ...setup.state, feel, open: { ...open, arsenal } } };
}

function App(): ReactElement {
  const base: GameSpec = useMemo(
    () => (theme && theme in UI_THEMES ? { ...fixture, look: { ...fixture.look, uiTheme: theme as GameSpec["look"]["uiTheme"] } } : fixture),
    [],
  );
  const real = useMemo(() => realGame(q.get("real"), q.get("moment")), []);
  const setup: ScenarioSetup & Partial<OpenSetup> = useMemo(() => real ?? dressed(withText(((): ScenarioSetup & Partial<OpenSetup> => {
    if (!openName) return scenario(base, name);
    const o = openScenario(openName, q.get("game"));
    const themed = theme && theme in UI_THEMES ? { ...o.spec, look: { ...o.spec.look, uiTheme: theme as GameSpec["look"]["uiTheme"] } } : o.spec;
    return withCross({ ...o, spec: themed });
  })())), [base]);
  const spec = setup.spec;
  const assets = useMemo(() => {
    const own = replaceRetiredFiles(mockAssets(spec, q.get("card") === "1" || !!world));
    if (!world) return own;
    const cast = openName ? own : worldAssets(own, world, __CAST__);
    return { ...cast, assets: { ...cast.assets, card: { ...cast.assets.card!, file: `../../packages/runtime/dev-ui/dist/cards/${world.id}.jpg`, w: 1280, h: 720, frames: {} } } };
  }, [spec]);
  const sim = useMemo(() => (real ? new RealSim(real) : new MockSim(spec, setup, openName ? openUi : undefined)), [spec, setup]);
  const controls = useMemo(() => {
    const mode = q.get("controls");
    if (!mode) return undefined;
    const creator = mode === "creator"
      ? async (c: unknown) => {
        sim.log.push({ type: "save_controls", controls: c });
        return { ok: true, message: "Saved. Everyone who plays this game now gets these controls." };
      }
      : undefined;
    return memoryControls(controlKind(spec), { creator, game: controlsOf(controlKind(spec), spec) });
  }, [spec, sim]);
  const yaw = setup.yaw ?? 0;
  const camera = useMemo(() => () => ({ yaw }), [yaw]);
  const saves = useMemo(() => {
    if (!setup.save) return undefined;
    const save = setup.save;
    return {
      peek: () => save,
      continueGame: () => {
        sim.log.push({ type: "continue" });
        sim.patch({ mode: "playing" });
        return true;
      },
    };
  }, [setup, sim]);
  const at = useMemo(() => {
    const pe = setup.state.entities.find((e) => e.id === setup.state.player.entity);
    return openName && pe ? { x: pe.x, y: pe.y } : PLAYER_AT;
  }, [setup]);
  const gameRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState<GameInput | null>(null);
  const [paused, setPaused] = useState(setup.paused);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [volume, setVolume] = useState("");

  const cam = useRef({ dx: 0, dy: 0 });
  const project = useMemo(() => {
    if (q.get("noproject") === "1") return undefined;
    return (wx: number, wy: number) => {
      const el = gameRef.current;
      const w = el?.clientWidth ?? 0, h = el?.clientHeight ?? 0;
      const ppt = h / 11;
      const ax = spec.meta.view === "side" ? 0.38 : 0.5, ay = spec.meta.view === "side" ? 0.8 : 0.68;
      const x = w * ax + (wx - at.x - cam.current.dx) * ppt;
      const y = h * ay + (wy - at.y - cam.current.dy) * ppt;
      return { x, y, visible: x >= 0 && x <= w && y >= 0 && y <= h };
    };
  }, [spec, at]);

  useEffect(() => {
    const i = createDomInput({
      target: gameRef.current!,
      view: spec.meta.view,
      twinStick: spec.meta.view === "top" && spec.player.aim === "twin_stick",
      initialKind,
    });
    setInput(i);
    gameRef.current!.focus();
    const id = setInterval(() => {
      if (i.consumePause()) setPaused((p) => !p);
      if (!pausedRef.current) sim.step(openName ? readFrame(i, { renderer: null, state: sim.state, spec, aimFrom: { x: 400, y: 300 } }) : i.read({ x: 400, y: 300 }));
    }, 1000 / 60);
    (window as unknown as { __dev: unknown }).__dev = {
      sim, input: i, setPaused,
      pan: (dx: number, dy: number) => { cam.current = { dx, dy }; },
    };
    const helpAt = name === "help" ? setTimeout(() => window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyH", key: "h" })), 250) : 0;
    return () => {
      clearTimeout(helpAt);
      clearInterval(id);
      i.destroy();
    };
  }, [sim, spec]);

  return (
    <>
      {q.get("bare") === "1" ? null : (
        <nav className="dev-bar">
          {SCENARIOS.map((s) => <a key={s} href={`?${new URLSearchParams({ ...Object.fromEntries(q), state: s })}`} className={s === name && !openName ? "on" : ""}>{s}</a>)}
          <span>|</span>
          {OPEN_SCENARIOS.map((s) => <a key={s} href={`?${new URLSearchParams({ ...Object.fromEntries(q), state: s })}`} className={s === openName ? "on" : ""}>{s}</a>)}
          <span>|</span>
          {Object.keys(UI_THEMES).map((t) => <a key={t} href={`?${new URLSearchParams({ ...Object.fromEntries(q), theme: t })}`} className={t === spec.look.uiTheme ? "on" : ""}>{t}</a>)}
          <span>|</span>
          {["side", "top"].map((g) => <a key={g} href={`?${new URLSearchParams({ ...Object.fromEntries(q), game: g })}`} className={g === spec.meta.view ? "on" : ""}>{g}</a>)}
          <span className="dev-vol">{volume}</span>
        </nav>
      )}
      <div className="dev-game" ref={gameRef}>
        {world ? <WorldScene world={world} /> : <Scene spec={spec} />}
        {input && q.get("scene") !== "1" ? (
          <Hud
            store={sim.store}
            spec={spec}
            assets={assets}
            input={input}
            paused={paused}
            onPauseToggle={() => setPaused((p) => !p)}
            onRestart={() => location.reload()}
            onVolume={(m, s) => setVolume(`music ${m.toFixed(2)} sfx ${s.toFixed(2)}`)}
            project={project}
            world={setup.world}
            view={openName ? camera : undefined}
            saves={saves}
            controls={controls}
          />
        ) : null}
        {cross ? <Crosshair status={() => ({ show: true, hint: false, hitAge: -1, kill: false, feel: feelCue(spec, sim.state), reload: sim.state.open?.arsenal?.reload })} /> : null}
      </div>
    </>
  );
}

createRoot(document.getElementById("app")!).render(<App />);
