import type { CSSProperties, ReactElement } from "react";
import type { GameSpec } from "@gen/spec";
import type { World } from "./worlds";
import { TitleArt } from "../src/ui/screens/TitleArt";

const SPIKE = "../../../library/_spike";

function Prop({ cell, x, y, h, flip }: { cell: number; x: string; y: string; h: string; flip?: boolean }): ReactElement {
  const col = cell % 3;
  const row = Math.floor(cell / 3);
  const style: CSSProperties = {
    position: "absolute", left: x, bottom: y, height: h, aspectRatio: "1",
    backgroundImage: `url(${SPIKE}/props_sheet.webp)`, backgroundSize: "300% 300%",
    backgroundPosition: `${col * 50}% ${row * 50}%`, transform: `translateX(-50%)${flip ? " scaleX(-1)" : ""}`,
    filter: "drop-shadow(0 6px 4px rgba(0,0,0,.35))",
  };
  return <div style={style} />;
}

function Knight({ x, y, h }: { x: string; y: string; h: string }): ReactElement {
  return (
    <div style={{
      position: "absolute", left: x, bottom: y, height: h, aspectRatio: "1",
      backgroundImage: `url(${SPIKE}/pose_sheet.webp)`, backgroundSize: "300% 200%", backgroundPosition: "50% 0%",
      transform: "translateX(-50%)", filter: "drop-shadow(0 4px 3px rgba(0,0,0,.35))",
    }} />
  );
}

export function WorldScene({ world }: { world: World }): ReactElement {
  const s = world.scene;
  const layer = (file: string, bottom: string, height: string, opacity: number) => (
    <img src={`${SPIKE}/${file}`} alt="" style={{ position: "absolute", left: 0, bottom, width: "100%", height, objectFit: "cover", objectPosition: "50% 0", opacity }} />
  );
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: `linear-gradient(180deg,${s.sky},color-mix(in srgb,${s.sky} 55%,#000))` }}>
      <div style={{ position: "absolute", inset: 0, filter: s.grade }}>
        {layer(s.far, "44%", "46%", 0.8)}
        {layer(s.mid, "16%", "62%", 0.95)}
        {layer(s.near, "-12%", "58%", 1)}
      </div>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 45% 55%,rgba(255,240,210,.12),rgba(0,0,0,.42) 85%)" }} />
    </div>
  );
}

export function Scene({ spec }: { spec: GameSpec }): ReactElement {
  if (spec.meta.view === "side") {
    return (
      <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#223" }}>
        <TitleArt spec={spec} className="dev-fill" />
        <div style={{
          position: "absolute", left: 0, right: 0, bottom: 0, height: "24%",
          backgroundImage: `url(${SPIKE}/tex_floor.webp)`, backgroundSize: "260px", boxShadow: "inset 0 10px 18px rgba(0,0,0,.35)",
          borderTop: "6px solid #5f8a3a",
        }} />
        <Prop cell={1} x="8%" y="20%" h="52%" />
        <Prop cell={0} x="27%" y="20%" h="44%" />
        <Prop cell={2} x="45%" y="19%" h="20%" />
        <Prop cell={6} x="58%" y="20%" h="22%" />
        <Prop cell={1} x="74%" y="20%" h="48%" flip />
        <Prop cell={8} x="88%" y="20%" h="30%" />
        <Prop cell={3} x="63%" y="18%" h="14%" />
        <Knight x="38%" y="20%" h="24%" />
        <Prop cell={5} x="16%" y="2%" h="20%" />
        <Prop cell={4} x="52%" y="0%" h="16%" />
        <Prop cell={7} x="93%" y="1%" h="18%" />
      </div>
    );
  }
  return (
    <div style={{
      position: "absolute", inset: 0, overflow: "hidden", backgroundImage: `url(${SPIKE}/tex_floor.webp)`, backgroundSize: "380px",
    }}>
      <div style={{ position: "absolute", inset: 0, background: "radial-gradient(ellipse at 50% 55%, rgba(255,210,140,.18), rgba(10,20,30,.45) 75%)" }} />
      <Prop cell={0} x="10%" y="62%" h="34%" />
      <Prop cell={1} x="24%" y="70%" h="32%" />
      <Prop cell={1} x="86%" y="66%" h="36%" />
      <Prop cell={2} x="70%" y="58%" h="16%" />
      <Prop cell={3} x="34%" y="30%" h="14%" />
      <Prop cell={6} x="62%" y="36%" h="20%" />
      <Prop cell={8} x="44%" y="40%" h="20%" />
      <Prop cell={4} x="80%" y="12%" h="16%" />
      <Prop cell={5} x="14%" y="8%" h="18%" />
      <Prop cell={7} x="56%" y="6%" h="14%" />
      <div style={{
        position: "absolute", left: "50%", bottom: "32%", height: "20%", aspectRatio: "1", transform: "translateX(-50%)",
        backgroundImage: `url(${SPIKE}/hero_single.webp)`, backgroundSize: "contain", filter: "drop-shadow(0 6px 4px rgba(0,0,0,.4))",
      }} />
    </div>
  );
}
