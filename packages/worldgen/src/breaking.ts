import { GEN_OPEN_SECRETS, type GameSpec } from "@gen/spec";

const LEAVES_BLOCKS = new Set(["none", "heal_pulse", "orbit", "auto_shot"]);

const breaksWith = (spec: GameSpec, weapons: Set<string>): boolean => spec.weapons.some((w) => weapons.has(w.id) && !LEAVES_BLOCKS.has(w.kind));

const loadout = (spec: GameSpec): string[] => [spec.player.primary, spec.player.secondary, spec.player.special];

const weaponItems = (spec: GameSpec, held: (id: string) => boolean): string[] => spec.items.filter((i) => i.kind === "weapon" && i.ref && held(i.id)).map((i) => i.ref);

export const startBreaksBlocks = (spec: GameSpec): boolean => breaksWith(spec, new Set([...loadout(spec), ...weaponItems(spec, (id) => spec.player.items.some((p) => p.item === id && p.n > 0))]));

export const everBreaksBlocks = (spec: GameSpec): boolean => breaksWith(spec, new Set([...loadout(spec), ...weaponItems(spec, () => true)]));

export const opensSecrets = (spec: GameSpec): boolean => (spec.meta.gen ?? 1) >= GEN_OPEN_SECRETS && !startBreaksBlocks(spec);

export const screensSecrets = (spec: GameSpec): boolean =>
  !spec.open && spec.meta.view === "top" && !startBreaksBlocks(spec) && spec.regions.some((r) => r.beats.some((b) => b.beat === "secret"));
