import { libraryUnreadReuse, type ReferencePack, type ReuseNote } from "@gen/spec";

export interface ReuseCounts {
  art: number;
  sprites: number;
  games: string[];
  combinations: number;
  world?: number;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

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
