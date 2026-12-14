/**
 * What a job reused from published games, told to the creator in plain words
 * (PipelineOutput.reuse, shown on the progress screen and the play page).
 *
 * Only true lines: each one is written from a count of what this run actually used.
 * Undefined when there was no pack (nothing was close enough, so nothing was used).
 */
import { libraryUnreadReuse, type ReferencePack, type ReuseNote } from "@gen/spec";

export interface ReuseCounts {
  /** Characters and objects drawn with library art a close game had proven. */
  art: number;
  /** Sprites made for an earlier game, used instead of drawing new ones. */
  sprites: number;
  /** Source games the used art and sprites came from (kept for the report; the note counts the pack's sources). */
  games: string[];
  /** Combination entries the prompt blocks offered (reference/block.ts, offeredCombinations). */
  combinations: number;
  /** World slots (ground, walls, scenery) that took a proven choice. */
  world?: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** The note of a job whose library could not be read: one true line, no counts (ReuseNote.library). */
export function unreadNote(): ReuseNote {
  return libraryUnreadReuse();
}

export function reuseNote(pack: ReferencePack | null | undefined, used: ReuseCounts): ReuseNote | undefined {
  if (!pack || !pack.sources.length) return undefined;
  const looked = pack.sources.length;
  const lines = [`Looked at ${plural(looked, "published game", "published games")} like this one.`];
  if (used.art > 0) lines.push(`Used art that already worked there for ${plural(used.art, "character or object", "characters and objects")}.`);
  if ((used.world ?? 0) > 0) lines.push(`Used the same ground and scenery art for ${plural(used.world!, "part", "parts")} of the world.`);
  if (used.sprites > 0) lines.push(`Reused ${plural(used.sprites, "sprite", "sprites")} made for an earlier game instead of drawing ${used.sprites === 1 ? "a new one" : "new ones"}.`);
  if (used.combinations > 0) lines.push("Showed the designer set-ups that playtests had proven there. The story, names and dialogue are new.");
  if (lines.length === 1) lines.push("Nothing from them fitted this game, so everything was made new.");
  return { lines, games: looked, art: used.art, sprites: used.sprites, combinations: used.combinations };
}
