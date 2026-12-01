/**
 * HUD, dialogue, menus and touch controls drawn over the canvas.
 *
 * Mount it inside the element passed to `createInput` as `target`, so the
 * input layer treats focus on HUD buttons as focus on the game. It covers the
 * game container (position: absolute; inset: 0) and only takes pointer events
 * where it draws something interactive.
 *
 * Data flow
 * - State: read from `props.store` on each notification (never assumes 60 Hz).
 * - Events: drained on each notification into the notice lanes.
 * - Commands: sent with `input.pushUi`, delivered to the sim with the next read.
 * - Input mode: while any menu is open the HUD puts a `GameInput` in "menu"
 *   mode, so keys and pad buttons navigate instead of acting in the game.
 *   While paused, the pause menu handles Escape/Start (resume) itself; the
 *   shell's `consumePause` only fires during play.
 */
import {
  useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement,
} from "react";
import type { SimEvent, UiCommand } from "@gen/spec";
import type { HudProps, HudStore, InputKind, InputSource } from "../contracts";
import { isGameInput } from "../input/dom";
import { relevantButtons } from "../input/relevance";
import { injectStyles } from "./styles";
import { Notices } from "./notices";
import { HudContext, type HudCtx } from "./context";
import { NavProvider, NavRegistry } from "./nav";
import { PlayHud } from "./play/PlayHud";
import { TouchControls } from "./TouchControls";
import { IntroScreen, TitleScreen } from "./screens/TitleIntro";
import { DialogueScreen } from "./screens/Dialogue";
import { DeadScreen, EndScreen, LevelUpScreen, ShopScreen } from "./screens/Menus";
import { PauseMenu, loadVolume } from "./screens/Pause";
import { Icon } from "./icons";

export { TouchControls } from "./TouchControls";
export { Notices } from "./notices";
export { HUD_CSS, injectStyles } from "./styles";
export { THEME_VARS } from "./themes";

/** Re-render on every store notification; drain events into the notices as they arrive. */
function useStore(store: HudStore, onEvents: (e: SimEvent[]) => void): number {
  const version = useRef(0);
  const cb = useRef(onEvents);
  cb.current = onEvents;
  const subscribe = useCallback(
    (notify: () => void) => {
      const pump = () => {
        const ev = store.drainEvents();
        if (ev.length) cb.current(ev);
        version.current++;
        notify();
      };
      // Events published before we subscribed.
      pump();
      return store.subscribe(pump);
    },
    [store],
  );
  return useSyncExternalStore(subscribe, () => version.current, () => 0);
}

function useInputKind(input: InputSource): InputKind {
  const [kind, setKind] = useState<InputKind>(input.kind);
  useEffect(() => {
    setKind(input.kind);
    return input.onKindChange(setKind);
  }, [input]);
  return kind;
}

/** Re-render when notices change, and expire them on time. */
function useNotices(notices: Notices): void {
  useSyncExternalStore(
    useCallback((fn: () => void) => notices.subscribe(fn), [notices]),
    () => notices.version,
    () => 0,
  );
  const deadline = notices.nextDeadline();
  useEffect(() => {
    if (deadline === null) return;
    const t = setTimeout(() => notices.tick(), Math.max(16, deadline - performance.now() + 5));
    return () => clearTimeout(t);
  }, [deadline, notices]);
}

function RotateHint(): ReactElement | null {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <div className="gx-rotate" data-gx-ui="" role="alert">
      <Icon name="phone" />
      <p className="gx-display" style={{ fontSize: "1.3em" }}>Turn your device sideways</p>
      <p style={{ opacity: 0.75 }}>This game plays in landscape.</p>
      <button type="button" className="gx-btn" onClick={() => setDismissed(true)}>Play anyway</button>
    </div>
  );
}

export function Hud(props: HudProps): ReactElement {
  const { store, spec, assets, input, paused, onPauseToggle, onRestart, onVolume } = props;
  const soundRef = useRef(props.onSound);
  soundRef.current = props.onSound;
  const sound = useCallback((name: string) => soundRef.current?.(name), []);
  useInsertionEffect(() => injectStyles(), []);

  const notices = useMemo(() => new Notices(() => performance.now()), []);
  const registry = useMemo(() => new NavRegistry(), []);
  useStore(store, (ev) => notices.handle(ev, spec));
  useNotices(notices);
  const state = store.getState();
  const kind = useInputKind(input);
  const game = isGameInput(input) ? input : null;

  const p = state.player;
  const relevant = useMemo(
    () => relevantButtons(spec, p),
    [spec, p.weapons.primary, p.weapons.secondary, p.weapons.special, p.abilities.join(","), p.quickItem],
  );
  useEffect(() => game?.setRelevant(relevant), [game, relevant]);

  const playing = state.mode === "playing" || state.mode === "transition";
  const menuOpen = paused || !playing;
  useEffect(() => game?.setMode(menuOpen ? "menu" : "game"), [game, menuOpen]);
  useEffect(() => notices.setPaused(paused), [notices, paused]);
  // A new run (restart) starts on the title screen with a clean slate.
  useEffect(() => {
    if (state.mode === "title") {
      notices.clear();
      notices.endText = "";
    }
  }, [state.mode, notices]);

  // Apply saved volume once, so the shell's audio matches the sliders.
  const volumeRef = useRef(onVolume);
  volumeRef.current = onVolume;
  useEffect(() => {
    const v = loadVolume();
    if (v) volumeRef.current(v.music, v.sfx);
  }, []);

  const send = useCallback((cmd: UiCommand) => input.pushUi(cmd), [input]);
  const ctx: HudCtx = {
    spec, assets, state, input, game, kind, view: spec.meta.view, notices, relevant, send, paused,
    sound,
  };

  const active = !paused;
  const openPause = () => {
    if (!paused) onPauseToggle();
  };
  let screen: ReactElement | null = null;
  switch (state.mode) {
    case "title":
      screen = <TitleScreen active={active} />;
      break;
    case "intro":
      screen = <IntroScreen active={active} />;
      break;
    case "playing":
    case "transition":
      screen = (
        <>
          {kind === "touch" && !paused && state.mode === "playing" ? <TouchControls /> : null}
          <PlayHud onPause={onPauseToggle} />
        </>
      );
      break;
    case "dialogue":
      screen = <><PlayHud quiet onPause={onPauseToggle} /><DialogueScreen active={active} onPause={openPause} /></>;
      break;
    case "shop":
      screen = <><PlayHud quiet onPause={onPauseToggle} /><ShopScreen active={active} /></>;
      break;
    case "levelup":
      screen = <><PlayHud quiet onPause={onPauseToggle} /><LevelUpScreen active={active} onPause={openPause} /></>;
      break;
    case "dead":
      screen = <DeadScreen active={active} />;
      break;
    case "won":
    case "lost":
      screen = <EndScreen active={active} onRestart={onRestart} />;
      break;
  }

  return (
    <HudContext.Provider value={ctx}>
      <NavProvider input={input} registry={registry}>
        <div className="gx-root" data-theme={spec.look.uiTheme}>
          <div className="gx-ui" data-kind={kind} data-mode={state.mode} data-view={spec.meta.view}>
            {screen}
            {paused ? <PauseMenu onResume={onPauseToggle} onRestart={onRestart} onVolume={onVolume} /> : null}
            <RotateHint />
          </div>
        </div>
      </NavProvider>
    </HudContext.Provider>
  );
}
