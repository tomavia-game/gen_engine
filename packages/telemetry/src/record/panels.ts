import type { OpenMenu, SimState, UiWord } from "@gen/spec";

const MENU_WORDS: Record<OpenMenu, UiWord> = { map: "map", inventory: "bag", craft: "craft", weapons: "wheel" };

export function panelOf(state: SimState): UiWord | null {
  if (state.mode === "shop") return "shop";
  const menu = state.mode === "menu" ? state.open?.menu : null;
  return menu ? MENU_WORDS[menu] ?? null : null;
}

export interface ClosedPanel {
  w: UiWord;
  ms: number;
}

export class PanelWatch {
  private word: UiWord | null = null;
  private ms = 0;

  see(word: UiWord | null, frameMs: number): ClosedPanel | null {
    if (word === this.word) {
      if (word) this.ms += frameMs;
      return null;
    }
    const closed = this.word ? { w: this.word, ms: this.ms } : null;
    this.word = word;
    this.ms = 0;
    return closed;
  }
}
