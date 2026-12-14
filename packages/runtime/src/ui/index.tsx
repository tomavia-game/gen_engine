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
import type { GameSpec, SimEvent, UiCommand } from "@gen/spec";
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
import { modalStack } from "./screens/modal";
import { DialogueScreen } from "./screens/Dialogue";
import { DeadScreen, EndScreen, LevelUpScreen, ShopScreen } from "./screens/Menus";
import { PauseMenu, loadVolume } from "./screens/Pause";
import { Icon } from "./icons";
import { HelpPanel } from "./screens/Help";
import { HELP_PAD_BUTTON, HELP_PAD_HOLD_BUTTON, isHelpKey } from "./HelpGlyph";
import { BACK_HOLD_MS } from "../input/openBindings";
import { OpenScreen, OpenTitle, OpenTouch, handleOpenEvents } from "./open";

export { TouchControls } from "./TouchControls";
export { Notices } from "./notices";
export { HUD_CSS, injectStyles } from "./styles";
export { THEME_VARS } from "./themes";

/** Re-render on every store notification; drain events into the notices as they arrive. */
function useStore(store: HudStore, onEvents: (e: SimEvent[]) => void): number {
  // Called on every notification, with or without events.
  const version = useRef(0);
  const cb = useRef(onEvents);
  cb.current = onEvents;
  const subscribe = useCallback(
    (notify: () => void) => {
      const pump = () => {
        cb.current(store.drainEvents());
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

/** Re-render when the bindings in force change (the choice notifies after every change). */
function useControlsVersion(controls: HudProps["controls"]): number {
  const [v, setV] = useState(0);
  useEffect(() => controls?.subscribe(() => setV((n) => n + 1)), [controls]);
  return v;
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

interface HelpLive {
  paused: boolean;
  help: boolean;
  mode: string;
}

const isTextEntry = (el: Element | null) =>
  !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || (el as HTMLElement).isContentEditable);

/**
 * H or Tab and the left stick click open and close "What now?"; Enter closes the
 * briefing card. Listens on its own (the input layer leaves these keys and that
 * button unbound) and only while focus is on the game, not in a host page form.
 * G2: in an open world the left stick click toggles sneaking, so there Back held for
 * BACK_HOLD_MS opens it instead (a tap of Back is the map, input/core.ts).
 */
function useHelpControls(
  rootRef: { current: HTMLElement | null },
  notices: Notices,
  h: { open(): void; close(): void; live: { current: HelpLive } },
  spec: GameSpec,
): void {
  const openWorld = !!spec.open;
  const specRef = useRef(spec);
  specRef.current = spec;
  const ref = useRef(h);
  ref.current = h;
  useEffect(() => {
    const ours = () => {
      const ae = document.activeElement;
      const host = rootRef.current?.parentElement;
      if (!ae || ae === document.body || ae === document.documentElement) return true;
      return !!host && host.contains(ae) && !isTextEntry(ae);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !ours()) return;
      const { live, open, close } = ref.current;
      const l = live.current;
      // The help action's keys in force, and Tab (input/inForce.ts).
      if (isHelpKey(e.code, specRef.current)) {
        if (l.help) close();
        else if (l.paused || l.mode !== "playing") return;
        else if (!e.repeat) open();
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if ((e.code === "Enter" || e.code === "NumpadEnter") && !l.paused && l.mode === "playing") {
        const brief = notices.visible("major").find((n) => n.kind === "briefing");
        if (brief) notices.dismiss(brief.id);
      }
    };
    window.addEventListener("keydown", onKey, true);
    let raf = 0;
    let was = false;
    let backSince = -1;
    const pads = typeof navigator !== "undefined" && typeof navigator.getGamepads === "function";
    const poll = () => {
      raf = requestAnimationFrame(poll);
      let down = false;
      if (openWorld) {
        let back = false;
        for (const p of navigator.getGamepads()) if (p?.connected && p.buttons[HELP_PAD_HOLD_BUTTON]?.pressed) back = true;
        const t = performance.now();
        if (!back) backSince = -1;
        else if (backSince < 0) backSince = t;
        down = back && t - backSince >= BACK_HOLD_MS;
      } else for (const p of navigator.getGamepads()) if (p?.connected && p.buttons[HELP_PAD_BUTTON]?.pressed) down = true;
      if (down && !was) {
        const { live, open, close } = ref.current;
        if (live.current.help) close();
        else if (!live.current.paused && live.current.mode === "playing") open();
      }
      was = down;
    };
    if (pads) raf = requestAnimationFrame(poll);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      cancelAnimationFrame(raf);
    };
  }, [rootRef, notices, openWorld]);
}

export function Hud(props: HudProps): ReactElement {
  const { store, spec, assets, input, paused, onPauseToggle, onRestart, onVolume } = props;
  const soundRef = useRef(props.onSound);
  soundRef.current = props.onSound;
  const sound = useCallback((name: string) => soundRef.current?.(name), []);
  const helpRef = useRef(props.onHelp);
  helpRef.current = props.onHelp;
  useInsertionEffect(() => injectStyles(), []);

  const notices = useMemo(() => Object.assign(new Notices(() => performance.now()), { cardsHoldHints: !!spec.open }), []);
  const rootRef = useRef<HTMLDivElement>(null);
  const registry = useMemo(() => new NavRegistry(), []);
  useStore(store, (ev) => {
    // Mode first: the briefing must queue ahead of the opening quest event it covers.
    notices.observe(store.getState());
    if (ev.length) notices.handle(ev, spec);
    if (ev.length) handleOpenEvents(notices, ev, spec, performance.now(), store.getState());
  });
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
      notices.endTitle = "";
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

  // "What now?" is the pause state with the help panel in place of the pause menu.
  const [help, setHelp] = useState(false);
  useEffect(() => {
    if (!paused) setHelp(false);
  }, [paused]);
  const live = useRef({ paused, help, mode: state.mode, onPauseToggle });
  live.current = { paused, help, mode: state.mode, onPauseToggle };
  const openHelp = useCallback(() => {
    const l = live.current;
    if (l.help || (l.mode !== "playing" && l.mode !== "transition")) return;
    const brief = notices.visible("major").find((n) => n.kind === "briefing");
    if (brief) notices.dismiss(brief.id);
    sound("ui_select");
    setHelp(true);
    helpRef.current?.();
    if (!l.paused) l.onPauseToggle();
  }, [notices, sound]);
  const closeHelp = useCallback(() => {
    setHelp(false);
    if (live.current.paused) live.current.onPauseToggle();
  }, []);
  useHelpControls(rootRef, notices, { open: openHelp, close: closeHelp, live }, spec);
  // Glyphs and hints follow a change of bindings at once (Pause, Controls).
  useControlsVersion(props.controls);

  const ctx: HudCtx = {
    spec, assets, state, input, game, kind, view: spec.meta.view, notices, relevant, send, paused,
    sound, store, project: props.project, drawnTop: props.drawnTop, openHelp, world: props.world, camera: props.view, saves: props.saves, graphics: props.graphics,
    cameraChoice: props.camera,
    controls: props.controls,
  };

  const active = !paused;
  const openPause = () => {
    if (!paused) onPauseToggle();
  };
  let screen: ReactElement | null = null;
  switch (state.mode) {
    case "title":
      screen = spec.open && props.saves ? <OpenTitle active={active} /> : <TitleScreen active={active} />;
      break;
    case "intro":
      screen = <IntroScreen active={active} />;
      break;
    case "playing":
    case "transition":
      screen = (
        <>
          {kind === "touch" && !paused && state.mode === "playing" ? (state.open ? <OpenTouch /> : <TouchControls />) : null}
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
      // #30: one modal at a time; the pause menu replaces a full-screen card (screens/modal.ts).
      screen = modalStack(state.mode, paused, help).includes("dead") ? <DeadScreen active={active} /> : null;
      break;
    case "menu":
    case "offer":
    case "failed":
    case "sleep":
      screen = <><PlayHud quiet onPause={onPauseToggle} /><OpenScreen active={active} /></>;
      break;
    case "won":
    case "lost":
      screen = modalStack(state.mode, paused, help).includes("end") ? <EndScreen active={active} onRestart={onRestart} /> : null;
      break;
  }

  return (
    <HudContext.Provider value={ctx}>
      <NavProvider input={input} registry={registry}>
        <div className="gx-root" data-theme={spec.look.uiTheme} ref={rootRef}>
          <div className="gx-ui" data-kind={kind} data-mode={state.mode} data-view={spec.meta.view}>
            {screen}
            {paused && help ? <HelpPanel onClose={closeHelp} /> : null}
            {paused && !help ? <PauseMenu onResume={onPauseToggle} onRestart={onRestart} onVolume={onVolume} telemetry={props.telemetry} /> : null}
            <RotateHint />
          </div>
        </div>
      </NavProvider>
    </HudContext.Provider>
  );
}
