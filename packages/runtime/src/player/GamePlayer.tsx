import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { GamePlayerProps, InputSource } from "../contracts";
import { Hud } from "../ui";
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
  const propsRef = useRef(props);
  propsRef.current = props;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    // Callbacks read the latest props so a parent re-render doesn't restart the game.
    const live: GamePlayerProps = {
      ...props,
      onEnd: (r, s) => propsRef.current.onEnd?.(r, s),
      onShots: props.onShots ? (shots) => propsRef.current.onShots?.(shots) : undefined,
    };
    const ctrl = new PlayerController(host, live, {
      onStatus: (s, msg) => setStatus({ s, msg }),
      onHud: setKit,
      onPaused: setPaused,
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
  }, [props.spec, props.assets, props.seed, props.balance, !!props.onShots, props.gameId]);

  const ctrl = ctrlRef.current;
  return (
    <div ref={hostRef} className={props.className} tabIndex={0} data-gen-player="" style={{ position: "relative", width: "100%", height: "100%", overflow: "hidden", background: "#000", outline: "none", touchAction: "none" }}>
      {kit && ctrl && !props.onShots && (
        <Hud
          store={kit.store}
          spec={props.spec}
          assets={props.assets}
          input={kit.input}
          paused={paused}
          onPauseToggle={ctrl.togglePause}
          onRestart={ctrl.restart}
          onVolume={ctrl.setVolume}
          onSound={ctrl.sound}
          project={ctrl.project}
          world={props.spec.open ? ctrl.builtWorld ?? undefined : undefined}
          view={ctrl.view}
          saves={ctrl.saves ?? undefined}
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
