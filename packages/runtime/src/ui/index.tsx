import {
  useCallback, useEffect, useInsertionEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement,
} from "react";
import { controlKind, type GameSpec, type SimEvent, type SimState, type UiCommand } from "@gen/spec";
import type { HudProps, HudStore, InputKind, InputSource } from "../contracts";
import { isGameInput } from "../input/dom";
import { relevantButtons } from "../input/relevance";
import { injectStyles } from "./styles";
import type { Notices } from "./notices";
import { Director, browserLearned } from "./director";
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
import { BoardPanel, hasBoard } from "./shape/Board";
import { BuildMenu } from "./shape/ShapeStrip";
import { boardKey } from "./shape/keys";
import { designStyle, designTone } from "./kits/made/design";
import { HELP_PAD_BUTTON, HELP_PAD_HOLD_BUTTON, isHelpKey } from "./HelpGlyph";
import { BACK_HOLD_MS } from "../input/openBindings";
import { boundInputs } from "../input/inForce";
import { OpenScreen, OpenTitle, OpenTouch } from "./open";
import { KitHud } from "./kits/KitHud";
import { useKitFlow } from "./kits/flow";
import { forcedKit, kitRuntime } from "./kits/runtime";
import { injectKitStyles } from "./kits/styles";
import { loadFonts } from "./kits/fonts/load";

export { TouchControls } from "./TouchControls";
export { Notices } from "./notices";
export { HUD_CSS, injectStyles } from "./styles";
export { THEME_VARS } from "./themes";

function useStore(store: HudStore, onEvents: (e: SimEvent[]) => void): number {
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
      pump();
      return store.subscribe(pump);
    },
    [store],
  );
  return useSyncExternalStore(subscribe, () => version.current, () => 0);
}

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
      if (isHelpKey(e.code, specRef.current)) {
        if (l.help) close();
        else if (l.paused || l.mode !== "playing") return;
        else if (!e.repeat) open();
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      if ((e.code === "Enter" || e.code === "NumpadEnter") && !l.paused && l.mode === "playing") {
        notices.dismissSeenBriefing();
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

const BOARD_PAD_BUTTON = 8;

interface BoardControls {
  ready: boolean;
  open: boolean;
  openBoard(): void;
  closeBoard(): void;
}

function useBoardControls(b: BoardControls, spec: GameSpec, state: SimState): void {
  const ref = useRef(b);
  ref.current = b;
  const has = hasBoard(state);
  const flat = !spec.open;
  useEffect(() => {
    if (!has) return;
    const flip = () => (ref.current.open ? ref.current.closeBoard() : ref.current.ready ? ref.current.openBoard() : undefined);
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || isTextEntry(document.activeElement)) return;
      if (e.code !== boardKey(controlKind(spec)) || (!ref.current.open && !ref.current.ready)) return;
      e.preventDefault();
      e.stopPropagation();
      flip();
    };
    window.addEventListener("keydown", onKey, true);
    let raf = 0;
    let was = false;
    const poll = () => {
      raf = requestAnimationFrame(poll);
      const down = navigator.getGamepads().some((p) => !!p?.connected && !!p.buttons[BOARD_PAD_BUTTON]?.pressed);
      if (down && !was) flip();
      was = down;
    };
    if (flat && typeof navigator.getGamepads === "function") raf = requestAnimationFrame(poll);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      cancelAnimationFrame(raf);
    };
  }, [has, flat, spec]);
}

function useMapHold(spec: GameSpec, store: HudStore): void {
  useEffect(() => {
    if (spec.meta.guidance !== "goal" || !spec.open) return;
    let timer = 0;
    let since = -1;
    const isMap = (e: KeyboardEvent) => boundInputs(controlKind(spec), "keyboard", "map").includes(e.code);
    const answer = () => {
      window.clearTimeout(timer);
      if (since < 0) return;
      since = -1;
      store.ask?.();
    };
    const down = (e: KeyboardEvent) => {
      if (e.repeat || !isMap(e) || isTextEntry(document.activeElement)) return;
      window.clearTimeout(timer);
      since = e.timeStamp;
      timer = window.setTimeout(answer, BACK_HOLD_MS);
    };
    const up = (e: KeyboardEvent) => {
      if (!isMap(e)) return;
      if (since >= 0 && e.timeStamp - since >= BACK_HOLD_MS) return answer();
      window.clearTimeout(timer);
      since = -1;
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
    };
  }, [spec, store]);
}

export function Hud(props: HudProps): ReactElement {
  const { store, spec, assets, input, paused, onPauseToggle, onRestart, onVolume } = props;
  const soundRef = useRef(props.onSound);
  soundRef.current = props.onSound;
  const sound = useCallback((name: string) => soundRef.current?.(name), []);
  const helpRef = useRef(props.onHelp);
  helpRef.current = props.onHelp;
  useInsertionEffect(() => injectStyles(), []);

  const director = useMemo(() => new Director({ spec, now: () => performance.now(), learned: browserLearned(spec) }), []);
  const notices: Notices = director.notices;
  const rootRef = useRef<HTMLDivElement>(null);
  const registry = useMemo(() => new NavRegistry(), []);
  useStore(store, (ev) => director.step(store.getState(), ev, performance.now()));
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
  useEffect(() => {
    if (state.mode === "title") {
      notices.clear();
      notices.endText = "";
      notices.endTitle = "";
    }
  }, [state.mode, notices]);

  const volumeRef = useRef(onVolume);
  volumeRef.current = onVolume;
  useEffect(() => {
    const v = loadVolume();
    if (v) volumeRef.current(v.music, v.sfx);
  }, []);

  const send = useCallback((cmd: UiCommand) => input.pushUi(cmd), [input]);

  const [help, setHelp] = useState(false);
  const [board, setBoard] = useState(false);
  useEffect(() => {
    if (!paused) setHelp(false);
    if (!paused) setBoard(false);
  }, [paused]);
  const live = useRef({ paused, help, mode: state.mode, onPauseToggle });
  live.current = { paused, help, mode: state.mode, onPauseToggle };
  const openHelp = useCallback(() => {
    const l = live.current;
    if (l.help || (l.mode !== "playing" && l.mode !== "transition")) return;
    notices.dismissSeenBriefing();
    store.ask?.();
    sound("ui_select");
    setHelp(true);
    helpRef.current?.();
    if (!l.paused) l.onPauseToggle();
  }, [notices, sound, store]);
  const closeHelp = useCallback(() => {
    setHelp(false);
    if (live.current.paused) live.current.onPauseToggle();
  }, []);
  const openBoard = useCallback(() => {
    const l = live.current;
    if (l.mode !== "playing") return;
    notices.dismissSeenBriefing();
    sound("ui_select");
    setHelp(false);
    setBoard(true);
    if (!l.paused) l.onPauseToggle();
  }, [notices, sound]);
  const closeBoard = useCallback(() => {
    setBoard(false);
    if (live.current.paused) live.current.onPauseToggle();
  }, []);
  useBoardControls({ ready: !paused && state.mode === "playing", open: board, openBoard, closeBoard }, spec, state);
  useHelpControls(rootRef, notices, { open: openHelp, close: closeHelp, live }, spec);
  useMapHold(spec, store);
  useControlsVersion(props.controls);

  const kit = useMemo(() => kitRuntime(spec, { touch: kind === "touch", force: forcedKit() }), [spec, kind]);
  const classic = kit.def.id === "classic";
  useInsertionEffect(() => {
    if (!classic) injectKitStyles();
  }, [classic]);
  useEffect(() => void loadFonts(kit.def.fonts), [kit.def]);
  const flow = useKitFlow({ state, spec, send, sound, notices, kit, director });

  const ctx: HudCtx = {
    kit,
    spec, assets, state, input, game, kind, view: spec.meta.view, notices, director, relevant, send, paused,
    sound, store, project: props.project, drawnTop: props.drawnTop, openHelp, openBoard, world: props.world, camera: props.view, saves: props.saves, graphics: props.graphics,
    cameraChoice: props.camera,
    controls: props.controls,
  };

  const active = !paused;
  const openPause = () => {
    if (!paused) onPauseToggle();
  };
  const hud = (quiet?: boolean) => classic
    ? <PlayHud quiet={quiet} onPause={onPauseToggle} />
    : <KitHud quiet={quiet} onPause={onPauseToggle} captions={flow.captions} />;
  let screen: ReactElement | null = null;
  switch (state.mode) {
    case "title":
      screen = spec.open && props.saves ? <OpenTitle active={active} /> : <TitleScreen active={active} />;
      break;
    case "intro":
      screen = flow.skipIntro ? null : <IntroScreen active={active} />;
      break;
    case "playing":
    case "transition":
      screen = (
        <>
          {kind === "touch" && !paused && state.mode === "playing" ? (state.open ? <OpenTouch /> : <TouchControls />) : null}
          {hud()}
          <BuildMenu />
        </>
      );
      break;
    case "dialogue":
      screen = <>{hud(true)}<DialogueScreen active={active} onPause={openPause} /></>;
      break;
    case "shop":
      screen = <>{hud(true)}<ShopScreen active={active} /></>;
      break;
    case "levelup":
      screen = <>{hud(true)}<LevelUpScreen active={active} onPause={openPause} /></>;
      break;
    case "dead":
      screen = modalStack(state.mode, paused, help).includes("dead") ? <DeadScreen active={active} /> : null;
      break;
    case "menu":
    case "offer":
    case "failed":
    case "sleep":
      screen = <>{hud(true)}{state.mode === "offer" && flow.skipOffer ? null : <OpenScreen active={active} />}</>;
      break;
    case "won":
    case "lost":
      screen = modalStack(state.mode, paused, help).includes("end") ? <EndScreen active={active} onRestart={onRestart} /> : null;
      break;
  }

  return (
    <HudContext.Provider value={ctx}>
      <NavProvider input={input} registry={registry}>
        <div className={classic ? "gx-root" : "gx-root gk"} data-theme={spec.look.uiTheme} data-kit={kit.def.id} data-enter={classic ? undefined : kit.def.motion.enter} ref={rootRef}
          {...(kit.design ? { "data-motif": kit.design.motif, "data-place": kit.design.place, "data-gauge": kit.design.gauge, "data-face": kit.design.face, "data-motion": kit.design.motion, "data-tone": designTone(kit.design) } : {})}
          style={classic ? undefined : ({ ...(kit.design ? designStyle(kit.design) : {}), ["--gk-game" as string]: kit.hud.accent ?? "#ffd23f", ["--gk-ms" as string]: `${kit.def.motion.ms}ms` })}>
          <div className="gx-ui" data-kind={kind} data-mode={state.mode} data-view={spec.meta.view}
            {...(classic ? {} : { "data-title": kit.def.screens.title, "data-pause": kit.def.screens.pause, "data-map": kit.def.screens.map, "data-dead": kit.def.screens.dead, "data-talk": kit.def.screens.talk, "data-wheel": kit.def.screens.wheel, "data-now": state.mode })}>
            {screen}
            {paused && help ? <HelpPanel onClose={closeHelp} /> : null}
            {paused && !help && board ? <BoardPanel onClose={closeBoard} /> : null}
            {paused && !help && !board ? <PauseMenu onResume={onPauseToggle} onRestart={onRestart} onVolume={onVolume} telemetry={props.telemetry} /> : null}
            <RotateHint />
          </div>
        </div>
      </NavProvider>
    </HudContext.Provider>
  );
}
