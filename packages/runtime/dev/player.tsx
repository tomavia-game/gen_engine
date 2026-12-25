import { drawnArt } from "./drawnArt";
import { createRoot } from "react-dom/client";
import { StrictMode, useState } from "react";
import { FIXTURES } from "@gen/spec/fixtures";
import { SIM_BOSS_BODY, type CreateSim, type GameSpec, type InputFrame, type ResolvedAssets, type Sim, type SimState } from "@gen/spec";
import { createSim as realSim } from "@gen/sim";
import { GamePlayer } from "../src/player/GamePlayer";
import { overrideEngine } from "../src/player/deps";
import { ScriptedSim } from "./scriptedSim";
import { worldFor } from "./worlds";
import { spikeAssets } from "./spikeAssets";
import { fleshVariant } from "./flesh";
import { courseSpec, courseWorld, recorded, withFeel, type CourseLog } from "./course";

declare global {
  interface Window {
    __shots?: { label: string; url: string }[];
    __ended?: string;
    __course?: CourseLog;
  }
}

const q = new URLSearchParams(location.search);
const game = q.get("game") ?? "side_emberwake";
const bundle = q.get("bundle") ? ((await (await fetch(`./dist/games/${q.get("bundle")}.json`)).json()) as { spec: GameSpec; assets: ResolvedAssets; balance?: Record<string, number> }) : null;
const picked = bundle?.spec ?? FIXTURES[game] ?? FIXTURES.side_emberwake!;
const fleshed = q.get("flesh") === "1" ? fleshVariant(picked) : picked;
const controlled: GameSpec = q.get("controls") ? { ...fleshed, controls: JSON.parse(q.get("controls")!) as GameSpec["controls"] } : fleshed;
const ruled: GameSpec = q.get("bodyRule") ? { ...controlled, meta: { ...controlled.meta, sim: q.get("bodyRule") === "attack" ? SIM_BOSS_BODY : 1 } } : controlled;
const course = q.get("world") === "course";
if (q.get("family")) Object.assign(ruled, { look: { ...ruled.look, ...drawnArt(q) } });
const spec: GameSpec = course ? courseSpec(ruled, q.get("feel"), (q.get("abilities") ?? "").split(",").filter(Boolean)) : withFeel(ruled, q.get("feel"));
const assets0: ResolvedAssets = q.get("assets") === "none" ? { base: "/library/", slots: {}, assets: {} } : bundle?.assets ?? spikeAssets("/library/");
const assets: ResolvedAssets = q.get("fakeart") === "1" ? await fakeCreatureArt(spec, assets0) : assets0;

async function fakeCreatureArt(s: GameSpec, a: ResolvedAssets): Promise<ResolvedAssets> {
  const manifest = (await (await fetch("/library/manifest.json")).json()) as { assets: ResolvedAssets["assets"][string][] };
  const stand = ["enm_rime_boar", "enm_thorn_wolf", "enm_m_ash_hound", "veh_brown_horse", "enm_m_gloom_wolf"];
  const out: ResolvedAssets = { ...a, slots: { ...a.slots }, assets: { ...a.assets } };
  (s.creatures ?? []).forEach((c, i) => {
    const key = `creature:${c.id}`;
    if (out.slots[key]) return;
    const want = c.kind === "steed" ? "veh_brown_horse" : stand[i % stand.length]!;
    const asset = manifest.assets.find((x) => x.id === want);
    if (!asset) return;
    out.assets[asset.id] = asset;
    out.slots[key] = { asset: asset.id };
  });
  return out;
}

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

if (course) {
  const log: CourseLog = { seed: 0, balance: null, steps: [] };
  window.__course = log;
  overrideEngine({ createSim: (o) => recorded(realSim(o), o, log), buildWorld: () => courseWorld(spec, q.has("foe") ? Number(q.get("foe")) : null) });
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
        seed={q.has("seed") ? Number(q.get("seed")) : undefined}
        balance={bundle?.balance}
        renderer={(q.get("renderer") as "auto" | "2d" | "3d" | null) ?? undefined}
        quality={(q.get("quality") as "low" | "high" | null) ?? undefined}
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

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
