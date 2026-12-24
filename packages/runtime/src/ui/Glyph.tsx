import type { ReactElement } from "react";
import type { View } from "@gen/spec";
import type { InputKind } from "../contracts";
import type { Action } from "../input/bindings";
import { controlLabel, type BindingProfile, type OpenAction } from "../input/openBindings";
import { Icon, type IconName } from "./icons";
import { useHud } from "./context";

export type GlyphAction = Action | "confirm" | "back" | "move" | "aim" | OpenAction;

const FACE = new Set(["A", "B", "X", "Y"]);

export const ACTION_ICON: Record<GlyphAction, IconName> = {
  jump: "jump", attack: "sword", secondary: "shot", special: "star", dash: "dash", interact: "hand", item: "potion",
  pause: "pause", confirm: "hand", back: "close", move: "wind", aim: "crit",
  reload: "restart", next: "chevron", prev: "chevron", wheel: "crit", map: "route", craft: "campfire", inventory: "gem", build: "plus",
  accelerate: "wind", brake: "down", steer: "wind", handbrake: "dash", horn: "sound", exit: "door", camera: "restart", select: "chevron",
  place: "plus", mine: "bomb", target: "crit", view: "route",
  sneak: "down", option: "hand", option2: "hand",
};

function one(label: string, kind: InputKind, key: number): ReactElement {
  if (kind === "gamepad") {
    if (FACE.has(label)) return <span key={key} className="gx-padb" data-b={label}>{label}</span>;
    return <span key={key} className="gx-padpill">{label}</span>;
  }
  return <span key={key} className="gx-key">{label}</span>;
}

export function GlyphFor({ action, kind, view, all, profile = "classic" }: { action: GlyphAction; kind: InputKind; view: View; all?: boolean; profile?: BindingProfile }): ReactElement {
  if (kind === "touch") {
    return (
      <span className="gx-glyph">
        <span className="gx-tapicon"><Icon name={ACTION_ICON[action]} /></span>
      </span>
    );
  }
  const labels = controlLabel(action, kind, view, profile);
  const shown = all ? labels : labels.slice(0, 1);
  return (
    <span className="gx-glyph" aria-label={labels.join(" or ")}>
      {shown.map((l, i) => one(l, kind, i))}
    </span>
  );
}

export function Glyph({ action, all }: { action: GlyphAction; all?: boolean }): ReactElement {
  const { kind, view, game } = useHud();
  return <GlyphFor action={action} kind={kind} view={view} all={all} profile={game?.profile} />;
}

export function ConfirmPrompt({ text }: { text: string }): ReactElement {
  const { kind } = useHud();
  if (kind === "touch") return <span>Tap {text}</span>;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: ".45em" }}>
      Press <Glyph action="confirm" /> {text}
    </span>
  );
}
