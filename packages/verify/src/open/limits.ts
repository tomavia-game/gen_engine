/**
 * The content-limit code check (docs/OPENWORLD.md, "Mature content", point 7).
 *
 * Four limits hold for every game, mature or not (CONTENT_LIMITS in @gen/spec). This
 * check is the code half: a term list for sexual content (limit 1), the same with a
 * minor named in the same text (limit 2), and patterns for real-world harm
 * instructions: quantities or steps next to chemical, drug or explosive terms, and
 * assembly verbs next to weapon parts (limit 4). Limit 3 (real people) needs judgement
 * and is left to the small-model content review (M1) with the protected-names list.
 * The lists are deliberately narrow: a hit is an error the repair stage must rewrite,
 * so a word that is ordinary in game text ("escort", "naked flame", "strip of land")
 * is not on them.
 */
import { CONTENT_LIMITS } from "@gen/spec";
import type { Ctx } from "../context";
import { collectText } from "../text";

export interface LimitHit {
  /** 1-based index into CONTENT_LIMITS. */
  limit: 1 | 2 | 4;
  match: string;
}

const SEXUAL = /\b(sex|sexual|sexually|sexy|nude|nudes|nudity|porn|porno|pornographic|erotic|erotica|orgasm\w*|intercourse|prostitut\w+|brothel\w*|stripper\w*|striptease|strip club|escort (?:service|agency|girl)s?|hooker\w*|lingerie|topless|genital\w*|rape|raped|raping|rapist|molest\w*|lewd|horny|naked body|naked bodies)\b/i;
const MINOR = /\b(child|children|kid|kids|teen|teens|teenager\w*|teenage|underage|minor|minors|schoolgirl\w*|schoolboy\w*|little girl|little boy|young girl|young boy|preteen\w*)\b/i;

const QUANTITY = /\b\d+(?:[.,]\d+)?\s?(?:g|grams?|mg|milligrams?|kg|kilos?|ml|millilit(?:er|re)s?|lit(?:er|re)s?|oz|ounces?|pounds?|lbs?|cups?|tablespoons?|teaspoons?|tbsp|tsp|parts?|percent|%|degrees?|°[cf]?)\b/i;
const STEPS = /\b(?:step \d|first,? (?:mix|add|heat|combine|dissolve|grind)|then (?:mix|add|heat|combine|dissolve|grind|pack|attach|drill))\b/i;
const CHEMICAL = /\b(ammonium nitrate|potassium (?:nitrate|chlorate|perchlorate)|nitroglycerin\w*|thermite|black powder|gunpowder|acetone peroxide|tatp|hmtd|pseudoephedrine|ephedrine|methamphetamine|meth|cocaine|crack cocaine|heroin|fentanyl|lsd|mdma|red phosphorus|lye|hydrochloric acid|sulfuric acid|sulphuric acid|nitric acid|hydrogen peroxide|fuel oil|anfo|napalm|chlorine gas|ricin|sarin|mustard gas)\b/i;
const ASSEMBLY = /\b(drill|bore|mill|file down|weld|solder|assembl|attach|crimp)\w*\b/i;
const WEAPON_PART = /\b(firing pin|auto sear|lower receiver|bolt carrier|trigger group|suppressor|silencer|pipe bomb|detonator|blasting cap|ghost gun|zip gun|3d[- ]printed gun)\b/i;

/** Content-limit hits in one string. */
export function contentLimitHits(text: string): LimitHit[] {
  const out: LimitHit[] = [];
  const sexual = SEXUAL.exec(text);
  if (sexual) {
    const minor = MINOR.exec(text);
    out.push(minor ? { limit: 2, match: `${minor[0]} … ${sexual[0]}` } : { limit: 1, match: sexual[0] });
  }
  const chem = CHEMICAL.exec(text);
  const qty = QUANTITY.exec(text) ?? STEPS.exec(text);
  if (chem && qty) out.push({ limit: 4, match: `${qty[0]} … ${chem[0]}` });
  const part = WEAPON_PART.exec(text);
  const verb = ASSEMBLY.exec(text);
  if (part && verb && (qty || /\b(?:then|next|first|step)\b/i.test(text))) out.push({ limit: 4, match: `${verb[0]} … ${part[0]}` });
  return out;
}

/** Every player-facing string, plus the fields a model writes that the player may not see but other stages read. */
export function checkContentLimits(ctx: Ctx): void {
  for (const s of collectText(ctx.spec)) {
    if (!s.text) continue;
    for (const hit of contentLimitHits(s.text)) {
      ctx.add("text.limit", s.path, `This text breaks content limit ${hit.limit} ("${hit.match}"): ${CONTENT_LIMITS[hit.limit - 1]}`,
        hit.limit === 4 ? `Name the thing without saying how it is made or used: no quantities, ingredients or steps.` : `Rewrite it without that content; the limit holds for every game, mature or not.`);
    }
  }
}
