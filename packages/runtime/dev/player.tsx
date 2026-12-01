/**
 * GamePlayer dev page. Mounts the real player shell on a fixture spec.
 *
 *   ?game=side_emberwake|top_lanternfox
 *   ?engine=scripted   use the scripted sim and hand-built world instead of @gen/sim and @gen/worldgen
 *   ?scene=<harness scene> (scripted engine only)
 *   ?shots=1           verification mode: run onShots and show the captured images
 *   ?assets=none       no art, placeholders only
 */
import { createRoot } from "react-dom/client";
import { useState } from "react";
import { FIXTURES } from "@gen/spec/fixtures";
import type { CreateSim, InputFrame, ResolvedAssets, Sim, SimState } from "@gen/spec";
import { GamePlayer } from "../src/player/GamePlayer";
import { overrideEngine } from "../src/player/deps";
import { ScriptedSim } from "./scriptedSim";
import { worldFor } from "./worlds";
import { spikeAssets } from "./spikeAssets";

declare global {
  interface Window {
    __shots?: { label: string; url: string }[];
    __ended?: string;
  }
}

const q = new URLSearchParams(location.search);
const game = q.get("game") ?? "side_emberwake";
const spec = FIXTURES[game] ?? FIXTURES.side_emberwake!;
const assets: ResolvedAssets = q.get("assets") === "none" ? { base: "/library/", slots: {}, assets: {} } : spikeAssets("/library/");

if (q.get("engine") === "scripted") {
  const scene = q.get("scene") ?? (spec.meta.view === "side" ? "pinewood" : "town");
  const createSim: CreateSim = ({ spec: s, world, autostart }) => {
    const area = world.areas[world.startArea]!;
    const inner = new ScriptedSim(area);
    const st = inner.state as SimState & { mode: SimState["mode"] };
    if (!autostart) st.mode = "title";
    const sim: Sim = {
      spec: s,
      world,
      get state() {
        return inner.state;
      },
      step(input: InputFrame) {
        if (st.mode === "title") {
          // Interact also starts, since the HUD (which sends "start") may still be a stub.
          if (input.ui?.type === "start" || input.buttons & 32) st.mode = "playing";
          return;
        }
        inner.step();
      },
      drainEvents: () => inner.drainEvents(),
      inject() {},
      save: () => "{}",
      load() {},
      solidAt: (x, y) => area.tiles[Math.floor(y) * area.w + Math.floor(x)] === 1,
    };
    return sim;
  };
  overrideEngine({ createSim, buildWorld: () => worldFor(scene) });
}

function App() {
  const [shots, setShots] = useState<{ label: string; url: string }[] | null>(null);
  const verify = q.get("shots") === "1";
  if (shots) {
    return (
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: 8, background: "#111" }}>
        {shots.map((s) => (
          <figure key={s.label} style={{ margin: 0, color: "#ccc", fontFamily: "sans-serif" }}>
            <img src={s.url} style={{ width: "100%" }} />
            <figcaption>{s.label}</figcaption>
          </figure>
        ))}
      </div>
    );
  }
  return (
    <div style={{ position: "fixed", inset: 0 }}>
      <GamePlayer
        spec={spec}
        assets={assets}
        onEnd={(r) => (window.__ended = r)}
        onShots={
          verify
            ? (list) => {
                const urls = list.map((s) => ({ label: s.label, url: URL.createObjectURL(s.blob) }));
                window.__shots = urls;
                setShots(urls);
              }
            : undefined
        }
      />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
