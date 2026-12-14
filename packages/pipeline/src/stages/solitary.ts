/**
 * "I am alone" (#102). A prompt that says the player is alone ("my ship has sunk and I am alone",
 * "the last survivor", "no one else") is carried as a constraint: intake marks the state, the run
 * adds a line to the creator's choices that the brief (and so its cast and checklist) reads, and
 * compile adds a manual checklist line so the review sees the promise. The story bible of an open
 * world (stream K's skills) still has to honour it: see docs/study/ROOT-CAUSES.md, #102.
 */

const ALONE = /\b(i am|i'm|im|you are|you're|we are|left|stranded|completely|totally|all|utterly) alone\b|\bby (my|your)self\b|\bon (my|your) own\b|\b(the )?(only|last|sole) (survivor|person|one left|human|living soul|soul)\b|\bno one else\b|\bnobody else\b|\bnot another (soul|person)\b/;
const DENIED = /\b(not|never|isn't|isnt|no longer)\b[^.,;]{0,10}$/;

/** Does the prompt say the player is alone? */
/**
 * Off unless PIPELINE_SOLITARY=1 (code review 5, d2): the detection adds a binding line to the brief that
 * the creator never saw or chose, and its words are too wide ("on my own", "the only person"). It comes
 * back as an answer the creator sees on the design sheet.
 */
export function solitaryOn(env: Record<string, string | undefined>): boolean {
  return env.PIPELINE_SOLITARY === "1";
}

export function solitaryRequest(prompt: string): boolean {
  const p = prompt.toLowerCase();
  const m = ALONE.exec(p);
  return !!m && !DENIED.test(p.slice(Math.max(0, m.index - 20), m.index));
}

/** The line among the creator's choices the brief reads. */
export const SOLITARY_PREFERENCE =
  "The prompt says the player is alone. Keep it that way: no companions, allies, rivals, shopkeepers or crowds met in person. Other people may appear only as voices (a radio, letters, recordings) or as what they left behind, and threats are the place, the weather and creatures, not a cast.";

/** The checklist line compile adds for a solitary game (a manual check: the review reads it). */
export const SOLITARY_CHECK = "The player is alone, as the prompt asks: nobody met in person; others only as voices or traces.";
