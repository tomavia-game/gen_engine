/**
 * HUD dev page. Query parameters:
 *   state=<scenario>  title|intro|playing|boss|busy|dialogue|choices|shop|levelup|dead|won|lost|pause|transition
 *   theme=<uiTheme>   parchment|minimal|neon|pixel|spooky|cozy (default: the fixture's own)
 *   game=side|top     which fixture
 *   kind=keyboard|gamepad|touch   initial input device
 *   card=1            use a title card image instead of the generated one
 *   bare=1            hide the dev toolbar (screenshots)
 *   noproject=1       no projection (a harness without a renderer: no waypoint)
 *   state=ow_*        open-world scenarios (openMocks.ts); game=city|survival overrides the reference game
 *   controls=1        offer Pause, Controls with an in-memory ControlsChoice (controlsMock.ts);
 *                     controls=creator also offers "Save as this game's controls"
 *   qtitle=<text>     the main quest's title (scripts/hud-layout.mjs: the longest allowed title, #141)
 *   synopsis=<text>   the game's synopsis (the title screen's long synopsis, #140)
 * The page runs a fake sim at 60 Hz, so every menu can be driven with the
 * real input layer. `window.__dev` exposes the sim for automated checks.
 */
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { FIXTURES } from "@gen/spec/fixtures";
import { UI_THEMES, controlKind, type GameSpec } from "@gen/spec";
import { Hud } from "../src/ui";
import { replaceRetiredFiles } from "../src/assets/retired";
import { createDomInput, type GameInput } from "../src/input/dom";
import { readFrame } from "../src/input/camera";
import type { InputKind } from "../src/contracts";
import { MockSim, PLAYER_AT, SCENARIOS, mockAssets, scenario, type Scenario, type ScenarioSetup } from "./mocks";
import { OPEN_SCENARIOS, openScenario, openUi, type OpenScenario, type OpenSetup } from "./openMocks";
import { Scene } from "./Scene";
import { memoryControls } from "./controlsMock";

const q = new URLSearchParams(location.search);
const openName = (OPEN_SCENARIOS as readonly string[]).includes(q.get("state") ?? "") ? (q.get("state") as OpenScenario) : null;
const name = (SCENARIOS as readonly string[]).includes(q.get("state") ?? "") ? (q.get("state") as Scenario) : "playing";
const fixture = q.get("game") === "top" ? FIXTURES.top_lanternfox! : FIXTURES.side_emberwake!;
const theme = q.get("theme");
const kindParam = q.get("kind");
const initialKind: InputKind | undefined = kindParam === "gamepad" || kindParam === "touch" || kindParam === "keyboard" ? kindParam : undefined;

/** Text overrides for layout checks: the main quest's title and the synopsis. */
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

function App(): ReactElement {
  const base: GameSpec = useMemo(
    () => (theme && theme in UI_THEMES ? { ...fixture, look: { ...fixture.look, uiTheme: theme as GameSpec["look"]["uiTheme"] } } : fixture),
    [],
  );
  const setup: ScenarioSetup & Partial<OpenSetup> = useMemo(() => withText(((): ScenarioSetup & Partial<OpenSetup> => {
    if (!openName) return scenario(base, name);
    const o = openScenario(openName, q.get("game"));
    const themed = theme && theme in UI_THEMES ? { ...o.spec, look: { ...o.spec.look, uiTheme: theme as GameSpec["look"]["uiTheme"] } } : o.spec;
    return { ...o, spec: themed };
  })()), [base]);
  const spec = setup.spec;
  const assets = useMemo(() => replaceRetiredFiles(mockAssets(spec, q.get("card") === "1")), [spec]);
  const sim = useMemo(() => new MockSim(spec, setup, openName ? openUi : undefined), [spec, setup]);
  const controls = useMemo(() => {
    const mode = q.get("controls");
    if (!mode) return undefined;
    const creator = mode === "creator"
      ? async (c: unknown) => {
        sim.log.push({ type: "save_controls", controls: c });
        return { ok: true, message: "Saved. Everyone who plays this game now gets these controls." };
      }
      : undefined;
    return memoryControls(controlKind(spec), { creator });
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
  // The point the fake camera centres on: the player of the scenario.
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

  // A fake camera over the painted Scene: the player stands where Scene draws the hero, and one
  // tile is an eleventh of the view's height. `__dev.pan(dx, dy)` moves the camera in tiles.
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
      // Open worlds read through the input layer's frame builder, as the shell does: menu keys become UI commands.
      if (!pausedRef.current) sim.step(openName ? readFrame(i, { renderer: null, state: sim.state, spec, aimFrom: { x: 400, y: 300 } }) : i.read({ x: 400, y: 300 }));
    }, 1000 / 60);
    (window as unknown as { __dev: unknown }).__dev = {
      sim, input: i, setPaused,
      pan: (dx: number, dy: number) => { cam.current = { dx, dy }; },
    };
    // The help scenario opens "What now?" the way a player does.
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
        <Scene spec={spec} />
        {input ? (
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
      </div>
    </>
  );
}

createRoot(document.getElementById("app")!).render(<App />);
