import { describe, expect, it } from "vitest";
import { SENTENCE_LIMITS, TEXT_RULES, TEXT_VOICES, splitSentences, wordCount } from "@gen/spec";
import { GENRES } from "./genre_ids";
import { axisById } from "./onboarding";
import { VOICE_CARDS, limitLines, pickTextStyle, voiceBlock } from "./voices";

describe("voice cards", () => {
  it("there is one card for every voice, with rules and sample lines", () => {
    for (const v of TEXT_VOICES) {
      const c = VOICE_CARDS[v];
      expect(c.voice).toBe(v);
      expect(c.rules.length).toBeGreaterThanOrEqual(3);
      expect(c.never.length).toBeGreaterThanOrEqual(3);
    }
  });

  it("each card's own sample lines keep the limits and the rules they teach", () => {
    for (const v of TEXT_VOICES) {
      for (const line of Object.values(VOICE_CARDS[v].lines)) {
        expect(wordCount(line), line).toBeLessThanOrEqual(SENTENCE_LIMITS.lean.byKind.dialogue.words);
        expect(splitSentences(line).length, line).toBeLessThanOrEqual(3);
      }
    }
  });

  it("the same job always gets the same style, for every genre, mood and amount of story", () => {
    const moods = axisById("tone").options.map((o) => o.id);
    const stories = axisById("narrative").options.map((o) => o.id);
    const seen = new Set<string>();
    for (const genre of GENRES) for (const mood of moods) for (const narrative of stories) {
      const a = pickTextStyle({ genre, mood, narrative });
      expect(pickTextStyle({ genre, mood, narrative })).toEqual(a);
      expect(a.density).not.toBe("full");
      seen.add(a.voice);
    }
    expect([...seen].sort()).toEqual([...TEXT_VOICES].sort());
    expect(pickTextStyle({ genre: "city_sandbox", mood: "heroic", narrative: "some" })).toEqual({ voice: "gruff", density: "lean", rules: TEXT_RULES });
    expect(pickTextStyle({ genre: "cozy_exploration", mood: "cozy", narrative: "rich" })).toEqual({ voice: "warm", density: "lean", rules: TEXT_RULES });
    expect(pickTextStyle({ genre: "survivor_arena", mood: "intense", narrative: "light" })).toEqual({ voice: "clipped", density: "bare", rules: TEXT_RULES });
    expect(pickTextStyle({ genre: "unknown", mood: "unknown", narrative: "" })).toEqual({ voice: "plain", density: "lean", rules: TEXT_RULES });
  });

  it("the block a writing stage reads names the voice and every limit, and is empty for the full density", () => {
    expect(voiceBlock({ voice: "gruff", density: "full" })).toBe("");
    const b = voiceBlock({ voice: "gruff", density: "lean" });
    expect(b).toContain("Gruff");
    expect(b).toContain("dialogue line: at most 20 words in at most 2 sentences");
    expect(b).toContain("intro: 1 line, no more");
    expect(limitLines({ voice: "plain", density: "bare" })).toContain("intro line: leave it empty");
    expect(limitLines({ voice: "plain", density: "bare" })).toContain("dialogue line: at most 9 words");
    const whole = voiceBlock({ voice: "gruff", density: "lean", rules: TEXT_RULES });
    expect(whole).toContain(`dialogue line: at most ${SENTENCE_LIMITS.lean.byKind.dialogue.words} words in at most ${SENTENCE_LIMITS.lean.byKind.dialogue.sentences} sentences`);
    expect(whole).toContain(VOICE_CARDS.gruff.lines.giver);
    expect(b).not.toContain(VOICE_CARDS.gruff.lines.giver);
  });
});
