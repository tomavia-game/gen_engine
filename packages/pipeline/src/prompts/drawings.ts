import { ART_FAMILIES, type ArtFamily, type ArtSpec, type GameSpec } from "@gen/spec";
import { drawingGuide } from "../drawings/guide";
import type { Subject } from "../drawings/subjects";

const HAND: Record<ArtFamily, string> = {
  storybook: "Soft rounded shapes, warm colours, a gentle face.",
  grit: "Adult proportions, muted colours, layered clothes and gear. Worn edges: a torn hem, a patch, a strap, a stain. Shade every big shape once darker on the side away from the light.",
  ink: "Heavy black shapes first: use dark for whole coats, hair and shadows, then cut one flat light shape into them. One accent colour, once. Few shapes, sharp corners.",
  minimal: "As few shapes as will do: flat areas, no outlines, no wrinkles, no face beyond one mark. The outline of the whole must say who it is.",
};

export function drawingsSystem(family: ArtFamily): string {
  return `You draw the people, creatures and things of one game as vector parts. They are seen together on one screen, small and moving, by teenagers and adults.

# How a drawing is made
${drawingGuide()}

# The look of this game: ${ART_FAMILIES[family].label}
${ART_FAMILIES[family].desc} ${HAND[family]}

# Your job
Draw each thing asked for, once, under its own ref. Follow its description: who it is must be readable from the outline alone. Draw only the person, creature or thing, never what stands around it. Never copy a character from another game, film or comic.`;
}

export function drawingsUser(spec: GameSpec, art: ArtSpec, subjects: readonly Subject[], cast: readonly Subject[], problems?: string): string {
  const colours = (["dark", "light", "accent", "second"] as const).flatMap((k) => (art[k] ? [`${k} ${art[k]}`] : [])).join(", ");
  const others = cast.filter((s) => !subjects.includes(s));
  return [
    `The game: ${spec.meta.title}. ${spec.meta.synopsis} (${spec.meta.tone})`,
    colours ? `The game's colours: ${colours}. Keep to them and to quieter colours beside them.` : "",
    art.ground ? `The place behind them is ${art.ground}: nothing you draw may have that colour, or it looks like a hole.` : "",
    `Draw:\n${subjects.map((s) => `- ${s.ref}: ${s.what}`).join("\n")}`,
    others.length ? `Somebody else draws these at the same time, so make yours different from them:\n${others.map((s) => `- ${s.what}`).join("\n")}` : "",
    problems ?? "",
  ].filter(Boolean).join("\n\n");
}
