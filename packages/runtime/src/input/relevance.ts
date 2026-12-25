import { Button, type GameSpec, type PlayerView } from "@gen/spec";
import { handlingFor } from "../feel";

const PASSIVE_KINDS = new Set(["none", "orbit", "aura", "auto_shot"]);

function usesButton(spec: GameSpec, weaponId: string): boolean {
  if (!weaponId) return false;
  const w = spec.weapons.find((x) => x.id === weaponId);
  return !w || !PASSIVE_KINDS.has(w.kind);
}

export function powerPressed(spec: Pick<GameSpec, "signature">): boolean {
  const s = spec.signature;
  return !!s && (s.use === "tap" || s.use === "hold");
}

export function relevantButtons(
  spec: GameSpec,
  player: Pick<PlayerView, "weapons" | "abilities" | "quickItem">,
): number {
  let bits = Button.Interact;
  if (spec.meta.view === "side") bits |= Button.Jump;
  if (usesButton(spec, player.weapons.primary)) bits |= Button.Attack;
  if (usesButton(spec, player.weapons.secondary)) bits |= Button.Secondary;
  if (usesButton(spec, player.weapons.special) || player.abilities.includes("shield_block")) bits |= Button.Special;
  if (player.abilities.includes("dash") || player.abilities.includes("sprint")) bits |= Button.Dash;
  if (player.quickItem) bits |= Button.Item;
  if (powerPressed(spec)) bits |= Button.Power;
  if (spec.open) {
    if (spec.open.arsenal) bits |= Button.Next | Button.Prev | Button.Reload;
    if ((spec.vehicles?.length ?? 0) > 0) bits |= Button.Dash;
    if ((spec.blocks?.length ?? 0) > 0) bits |= Button.Attack | Button.Secondary;
    if (spec.open.explore) bits |= Button.Jump;
    if (player.abilities.includes("sneak")) bits |= Button.Sneak;
    const H = handlingFor(spec);
    if (H) {
      if (H.move.jump || H.move.mantle) bits |= Button.Jump;
      if (H.move.crouch) bits |= Button.Sneak;
      if (H.weapons.sights && spec.open.arsenal && !player.weapons.secondary) bits |= Button.Secondary;
    }
  }
  return bits;
}

export function usesTwinStick(spec: GameSpec): boolean {
  return spec.meta.view === "top" && spec.player.aim === "twin_stick";
}
