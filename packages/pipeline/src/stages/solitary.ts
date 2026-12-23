const ALONE = /\b(i am|i'm|im|you are|you're|we are|left|stranded|completely|totally|all|utterly) alone\b|\bby (my|your)self\b|\bon (my|your) own\b|\b(the )?(only|last|sole) (survivor|person|one left|human|living soul|soul)\b|\bno one else\b|\bnobody else\b|\bnot another (soul|person)\b/;
const DENIED = /\b(not|never|isn't|isnt|no longer)\b[^.,;]{0,10}$/;

export function solitaryOn(env: Record<string, string | undefined>): boolean {
  return env.PIPELINE_SOLITARY === "1";
}

export function solitaryRequest(prompt: string): boolean {
  const p = prompt.toLowerCase();
  const m = ALONE.exec(p);
  return !!m && !DENIED.test(p.slice(Math.max(0, m.index - 20), m.index));
}

export const SOLITARY_PREFERENCE =
  "The prompt says the player is alone. Keep it that way: no companions, allies, rivals, shopkeepers or crowds met in person. Other people may appear only as voices (a radio, letters, recordings) or as what they left behind, and threats are the place, the weather and creatures, not a cast.";

export const SOLITARY_CHECK = "The player is alone, as the prompt asks: nobody met in person; others only as voices or traces.";
