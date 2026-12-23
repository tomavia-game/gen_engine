import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { GamePlayerProps, InputSource } from "../contracts";
import { replaceRetiredFiles } from "../assets/retired";
import { Hud } from "../ui";
import { Crosshair } from "../ui/camera/Crosshair";
import { PlayerController, type PlayerStatus } from "./controller";
import type { HudStoreImpl } from "./hudStore";

const fill: CSSProperties = { position: "absolute", inset: 0, width: "100%", height: "100%" };

/**
 * The player shell: owns the game loop and wires sim, renderer, input, audio
 * and HUD. Fills its parent; give the parent (or `className`) a size.
 */
export function GamePlayer(props: GamePlayerProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const ctrlRef = useRef<PlayerController | null>(null);
  const [status, setStatus] = useState<{ s: PlayerStatus; msg?: string }>({ s: "loading" });
  const [kit, setKit] = useState<{ store: HudStoreImpl; input: InputSource } | null>(null);
  const [paused, setPaused] = useState(false);
  /** The one-line notice after an automatic switch to 2D, with the way back. */
  const [fell, setFell] = useState<"slow" | "failed" | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;
  // The one point where a game's stored asset entries enter the runtime: renderers and HUD
  // all draw from this copy, with redrawn-in-place library files swapped (assets/retired.ts).
  const assets = useMemo(() => replaceRetiredFiles(props.assets), [props.assets]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Callbacks read the latest props so a parent re-render doesn't restart the game.
    const live: GamePlayerProps = {
      ...props,
      assets,
      onStart: () => propsRef.current.onStart?.(),
      onEnd: (r, s) => propsRef.current.onEnd?.(r, s),
      onShots: props.onShots ? (shots) => propsRef.current.onShots?.(shots) : undefined,
      // The creator's save of the controls; read live so a parent re-render need not restart the game.
      onSaveControls: props.onSaveControls
        ? (c) => propsRef.current.onSaveControls?.(c) ?? Promise.resolve({ ok: false, message: "Saving controls is not available here." })
        : undefined,
    };
    const ctrl = new PlayerController(host, live, {
      onStatus: (s, msg) => setStatus({ s, msg }),
      onHud: setKit,
      onPaused: setPaused,
      onRenderer: (kind, reason) => setFell(kind === "2d" && reason !== "choice" ? reason : null),
    });
    ctrlRef.current = ctrl;
    // Reachable from the DOM for tests and debugging: el.__genPlayer.state.
    (host as HTMLDivElement & { __genPlayer?: PlayerController }).__genPlayer = ctrl;
    void ctrl.start();
    return () => {
      ctrl.destroy();
      ctrlRef.current = null;
    };
    // A new game, asset set or seed means a new run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.spec, assets, props.seed, props.balance, !!props.onShots, props.gameId]);

  // A host that changes `renderer` mid-game switches without restarting the game.
  const rendererProp = useRef(props.renderer);
  useEffect(() => {
    const r = props.renderer;
    if (r === rendererProp.current) return;
    rendererProp.current = r;
    if (r === "2d" || r === "3d") void ctrlRef.current?.switchTo(r, "choice");
  }, [props.renderer]);

  // The fallback notice goes away by itself.
  useEffect(() => {
    if (!fell) return;
    const t = setTimeout(() => setFell(null), 15000);
    return () => clearTimeout(t);
  }, [fell]);

  const ctrl = ctrlRef.current;
  return (
    <div ref={hostRef} className={props.className} tabIndex={0} data-gen-player="" style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#000", outline: "none", touchAction: "none" }}>
      {kit && ctrl && !props.onShots && (
        <Hud
          store={kit.store}
          spec={props.spec}
          assets={assets}
          input={kit.input}
          paused={paused}
          onPauseToggle={ctrl.togglePause}
          onRestart={ctrl.restart}
          onVolume={ctrl.setVolume}
          onSound={ctrl.sound}
          project={ctrl.project}
          drawnTop={ctrl.drawnTop}
          world={props.spec.open ? ctrl.builtWorld ?? undefined : undefined}
          view={ctrl.view}
          saves={ctrl.saves ?? undefined}
          graphics={props.spec.open && props.renderer !== "2d" && props.renderer !== "3d" ? ctrl.graphics : undefined}
          camera={ctrl.hasCamera ? ctrl.camera : undefined}
          onHelp={ctrl.help}
          telemetry={ctrl.telemetry ?? undefined}
          controls={ctrl.controls}
        />
      )}
      {kit && ctrl && !props.onShots && props.spec.open && <Crosshair status={ctrl.crosshair} />}
      {fell && ctrl && !props.onShots && (
        <FallbackNotice
          reason={fell}
          onBack={fell === "slow" ? () => { setFell(null); ctrl.graphics.set("3d"); } : undefined}
          onClose={() => setFell(null)}
        />
      )}
      {status.s === "loading" && <Notice title="Loading" body="" subtle />}
      {status.s === "nowebgl" && (
        <Notice
          title="This game needs WebGL"
          body="Your browser or device has graphics acceleration turned off or unavailable. Try another browser, enable hardware acceleration in your browser settings, or play on a different device."
        />
      )}
      {status.s === "lost" && <Notice title="Restoring graphics" body="The graphics device was reset. The game resumes in a moment." />}
      {status.s === "error" && <Notice title="Something went wrong" body={status.msg ?? "The game could not start."} />}
    </div>
  );
}

/**
 * One short line after the shell switched an open world to 2D by itself, offering the way
 * back (docs/OPENWORLD.md, "2D fallback"). The pause menu keeps the same choice.
 */
function FallbackNotice({ reason, onBack, onClose }: { reason: "slow" | "failed"; onBack?: () => void; onClose: () => void }) {
  const btn: CSSProperties = { font: "inherit", fontWeight: 700, color: "inherit", background: "rgba(255,255,255,0.14)", border: "1px solid rgba(255,255,255,0.35)", borderRadius: 6, padding: "4px 10px", cursor: "pointer" };
  return (
    <div role="status" data-gen-fallback={reason} data-gx-ui="" style={{ position: "absolute", bottom: 84, left: "50%", transform: "translateX(-50%)", zIndex: 20, display: "flex", alignItems: "center", gap: 10, maxWidth: "calc(100% - 24px)", boxSizing: "border-box", padding: "7px 10px 7px 14px", borderRadius: 8, background: "rgba(16,12,22,0.86)", color: "#f4ecdf", font: "14px/1.3 system-ui, sans-serif", boxShadow: "0 4px 18px rgba(0,0,0,0.35)" }}>
      <span>{reason === "slow" ? "3D was running slowly here, so the game switched to 2D." : "3D graphics are not available here; playing in 2D."}</span>
      {onBack && <button type="button" style={btn} onClick={onBack}>Back to 3D</button>}
      <button type="button" aria-label="Dismiss" style={{ ...btn, background: "transparent", border: "none", padding: "4px 6px" }} onClick={onClose}>✕</button>
    </div>
  );
}

function Notice({ title, body, subtle }: { title: string; body: string; subtle?: boolean }) {
  return (
    <div style={{ ...fill, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, boxSizing: "border-box", background: subtle ? "transparent" : "radial-gradient(circle at 50% 40%, #2a2238, #0d0a14)", color: "#f4ecdf", fontFamily: "system-ui, sans-serif", textAlign: "center", pointerEvents: subtle ? "none" : "auto" }}>
      <div style={{ maxWidth: 440 }}>
        <div style={{ fontSize: subtle ? 14 : 22, fontWeight: 700, letterSpacing: subtle ? 2 : 0, opacity: subtle ? 0.6 : 1, textTransform: subtle ? "uppercase" : "none" }}>{title}</div>
        {body && <p style={{ fontSize: 15, lineHeight: 1.5, opacity: 0.85, marginTop: 12 }}>{body}</p>}
      </div>
    </div>
  );
}
