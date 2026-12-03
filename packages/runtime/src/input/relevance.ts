/**
 * Which buttons the current game actually uses. Touch shows only these, and
 * the controls reference lists only these, so a game without a secondary
 * weapon never shows a dead button.
 */
import { Button, type GameSpec, type PlayerView } from "@gen/spec";

/** Weapon kinds that fire on their own and need no button. */
const PASSIVE_KINDS = new Set(["none", "orbit", "aura", "auto_shot"]);

function usesButton(spec: GameSpec, weaponId: string): boolean {
  if (!weaponId) return false;
  const w = spec.weapons.find((x) => x.id === weaponId);
  // An unknown id still came from the spec; show the button rather than hide a real attack.
  return !w || !PASSIVE_KINDS.has(w.kind);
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
  if (spec.open) {
    // Open worlds: the arsenal's buttons, the handbrake, and placing and mining blocks.
    if (spec.open.arsenal) bits |= Button.Next | Button.Prev | Button.Reload;
    if ((spec.vehicles?.length ?? 0) > 0) bits |= Button.Dash;
    if ((spec.blocks?.length ?? 0) > 0) bits |= Button.Attack | Button.Secondary;
    // G2: climbing and roof jumps (X1) use Jump on foot; sneaking (the `sneak` ability) is a toggle.
    if (spec.open.explore) bits |= Button.Jump;
    if (player.abilities.includes("sneak")) bits |= Button.Sneak;
  }
  return bits;
}

/** True when the top-view twin-stick aim stick should replace the attack button on touch. */
export function usesTwinStick(spec: GameSpec): boolean {
  return spec.meta.view === "top" && spec.player.aim === "twin_stick";
}
