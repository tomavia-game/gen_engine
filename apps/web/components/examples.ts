/** Starter prompts on the create screen. Chosen to show range; no existing games or characters named. */
export interface ExamplePrompt {
  genre: string;
  glyph: "book" | "sword" | "key" | "ring" | "spiral";
  prompt: string;
}

export const EXAMPLES: ExamplePrompt[] = [
  {
    genre: "Story adventure",
    glyph: "book",
    prompt: "A shy lighthouse keeper rows between foggy islands, returning lost things to the people who miss them.",
  },
  {
    genre: "Action platformer",
    glyph: "sword",
    prompt: "A tiny knight with a borrowed sword climbs a frozen mountain to relight the beacon that kept the valley warm.",
  },
  {
    genre: "Dungeon crawler",
    glyph: "key",
    prompt: "Delve beneath a sunken library where the books bite back and every floor rearranges itself overnight.",
  },
  {
    genre: "Survivor arena",
    glyph: "ring",
    prompt: "Hold a moonlit vegetable garden against endless waves of hungry snails, picking one odd upgrade at a time.",
  },
  {
    genre: "Something strange",
    glyph: "spiral",
    prompt: "You are the cuckoo who escaped a grandfather clock, and time comes unstitched wherever you fly.",
  },
];
