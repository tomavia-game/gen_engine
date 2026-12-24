export interface ExamplePrompt {
  genre: string;
  glyph: "book" | "sword" | "key" | "ring" | "spiral";
  prompt: string;
}

export const EXAMPLES: ExamplePrompt[] = [
  {
    genre: "Story adventure",
    glyph: "book",
    prompt: "You run the ferry between three islands. A passenger has gone missing, and you ask the others what they saw.",
  },
  {
    genre: "Action platformer",
    glyph: "sword",
    prompt: "A firefighter climbs a burning apartment building to reach the people on the roof.",
  },
  {
    genre: "Dungeon crawler",
    glyph: "key",
    prompt: "You are locked in the basement of a bank and have to get out past the guards, room by room.",
  },
  {
    genre: "Survivor arena",
    glyph: "ring",
    prompt: "Defend a petrol station against waves of zombies until the morning bus arrives.",
  },
  {
    genre: "Sneaking and puzzles",
    glyph: "spiral",
    prompt: "You break into a museum at night, get past the guards and switch off the alarms to take one painting.",
  },
];
