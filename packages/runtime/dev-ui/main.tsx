/**
 * HUD dev page. Query parameters:
 *   state=<scenario>  title|intro|playing|boss|busy|dialogue|choices|shop|levelup|dead|won|lost|pause|transition
 *   theme=<uiTheme>   parchment|minimal|neon|pixel|spooky|cozy (default: the fixture's own)
 *   game=side|top     which fixture
 *   kind=keyboard|gamepad|touch   initial input device
 *   card=1            use a title card image instead of the generated one
 *   bare=1            hide the dev toolbar (screenshots)
 * The page runs a fake sim at 60 Hz, so every menu can be driven with the
 * real input layer. `window.__dev` exposes the sim for automated checks.
 */
import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { createRoot } from "react-dom/client";
import { FIXTURES } from "@gen/spec/fixtures";
import { UI_THEMES, type GameSpec } from "@gen/spec";
import { Hud } from "../src/ui";
import { createDomInput, type GameInput } from "../src/input/dom";
import type { InputKind } from "../src/contracts";
import { MockSim, SCENARIOS, mockAssets, scenario, type Scenario } from "./mocks";
import { Scene } from "./Scene";

const q = new URLSearchParams(location.search);
const name = (SCENARIOS as readonly string[]).includes(q.get("state") ?? "") ? (q.get("state") as Scenario) : "playing";
const fixture = q.get("game") === "top" ? FIXTURES.top_lanternfox! : FIXTURES.side_emberwake!;
const theme = q.get("theme");
const kindParam = q.get("kind");
const initialKind: InputKind | undefined = kindParam === "gamepad" || kindParam === "touch" || kindParam === "keyboard" ? kindParam : undefined;

function App(): ReactElement {
  const base: GameSpec = useMemo(
    () => (theme && theme in UI_THEMES ? { ...fixture, look: { ...fixture.look, uiTheme: theme as GameSpec["look"]["uiTheme"] } } : fixture),
    [],
  );
  const setup = useMemo(() => scenario(base, name), [base]);
  const spec = setup.spec;
  const assets = useMemo(() => mockAssets(spec, q.get("card") === "1"), [spec]);
  const sim = useMemo(() => new MockSim(spec, setup), [spec, setup]);
  const gameRef = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState<GameInput | null>(null);
  const [paused, setPaused] = useState(setup.paused);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [volume, setVolume] = useState("");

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
      if (!pausedRef.current) sim.step(i.read({ x: 400, y: 300 }));
    }, 1000 / 60);
    (window as unknown as { __dev: unknown }).__dev = { sim, input: i, setPaused };
    return () => {
      clearInterval(id);
      i.destroy();
    };
  }, [sim, spec]);

  return (
    <>
      {q.get("bare") === "1" ? null : (
        <nav className="dev-bar">
          {SCENARIOS.map((s) => <a key={s} href={`?${new URLSearchParams({ ...Object.fromEntries(q), state: s })}`} className={s === name ? "on" : ""}>{s}</a>)}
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
          />
        ) : null}
      </div>
    </>
  );
}

createRoot(document.getElementById("app")!).render(<App />);
