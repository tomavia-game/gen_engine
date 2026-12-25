import { ART_FAMILIES, ART_FAMILY_IDS, type ArtFamily } from "@gen/spec";

const ORDER: readonly ArtFamily[] = [...ART_FAMILY_IDS].sort((a, b) => Number(a === "storybook") - Number(b === "storybook"));

export const LOOK_SHEET: readonly { id: "auto" | ArtFamily; label: string; hint: string }[] = [
  { id: "auto", label: "Let the game decide", hint: "It gets the look that suits its story." },
  ...ORDER.map((id) => ({ id, label: ART_FAMILIES[id].label, hint: ART_FAMILIES[id].desc })),
];

export const isArtFamily = (x: string): x is ArtFamily => (ART_FAMILY_IDS as readonly string[]).includes(x);
