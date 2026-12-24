import { maskTextNames, splitSentences, wordCount } from "@gen/spec";

export const SIGNS = [
  "clipped", "splice", "dropped", "verbless", "contrast", "triad", "tacked", "significance", "copula", "vocabulary", "stock", "quip", "setup",
  "feeling", "must", "screen", "label", "address", "dash", "exclaim", "hollow", "confides", "plea", "mood",
] as const;
export type Sign = (typeof SIGNS)[number];

export const SIGN_MEANS: Record<Sign, { is: string; instead: string }> = {
  clipped: { is: "is a run of clipped little sentences", instead: "Say it as one ordinary sentence, with the joining words left in." },
  splice: { is: "jams an order and its result together with a comma", instead: "Join them the way people do: \"if you ..., ...\", \"and then\", \"or\"." },
  dropped: { is: "drops the word a speaker would say before the noun", instead: "Put back \"the\", \"a\", \"my\" or \"your\"." },
  verbless: { is: "has no verb", instead: "Write a whole sentence, or leave the line out." },
  contrast: { is: "sets up one thing only to knock it down with another", instead: "Say the thing that is true and stop." },
  triad: { is: "lists three things in a row", instead: "Keep the one that matters here, or give the real number of them." },
  tacked: { is: "hangs an -ing phrase on the end to explain itself", instead: "End the sentence at the fact." },
  significance: { is: "tells the reader that something matters", instead: "Say what happened. Leave out what it means." },
  copula: { is: "avoids the word \"is\" or \"has\"", instead: "Write \"is\" or \"has\"." },
  vocabulary: { is: "uses a word that machines use far more than people do", instead: "Use the everyday word." },
  stock: { is: "uses stock fantasy or noir filler", instead: "Say something that is only true in this game." },
  quip: { is: "is a ready-made wisecrack", instead: "Say the plain fact behind it." },
  setup: { is: "announces a reveal before making it", instead: "Go straight to the thing itself." },
  feeling: { is: "narrates a feeling or the atmosphere", instead: "Say what is there, or leave it out." },
  must: { is: "orders the player about", instead: "Say what you want or what will happen." },
  screen: { is: "explains what the screen already shows", instead: "Leave it out." },
  label: { is: "reads like a heading or a numbered step", instead: "Say it as a sentence." },
  address: { is: "greets the player with a stock phrase", instead: "Start with what the person wants to say." },
  dash: { is: "uses a dash for punch", instead: "Use a full stop, a comma, a colon or brackets." },
  exclaim: { is: "shouts more than once", instead: "Keep one exclamation mark at most." },
  hollow: { is: "pads the line with a stock phrase", instead: "Cut the phrase." },
  confides: { is: "has a speaker name their own feeling", instead: "Say what they did, what they want or what they ask." },
  plea: { is: "begs or reproaches like a wounded friend", instead: "Name the one thing that happened, or make the threat." },
  mood: { is: "sets a mood and says nothing", instead: "Say what changed or what to do, in plain words, or leave it out." },
};

const MUST = /\b(?:you must (?:first|now)|remember to|be sure to|make sure (?:to|you)|don['’]?t forget to|do not forget to|in order to|feel free|the time has come|it['’]?s time to|it is time to|prepare (?:to|yourself)|are you ready|you can now|you are now able|good luck|your (?:task|mission|quest|objective) is to)\b/i;

const FEELING = /\b(?:you (?:can )?(?:feel|sense) (?:a|an|the|your|something|as|that)|a (?:sense|feeling) of|the air (?:is|feels|hangs|grows|smells|tastes|hums|crackles)|silence (?:falls|hangs|settles)|eerie|ominous|foreboding|unsettling|chills? (?:runs?|down)|heart (?:pounds|races|sinks)|something stirs|something (?:is )?watch(?:es|ing)|hangs heavy|heavy with|thick with)\b/i;

const SCREEN = /\b(?:markers?|mini-?map|waypoints?|on (?:your|the) map|the map shows|tracker|quest log|objective list|health bar|the hud|press(?:ing)? (?:the |[A-Z]\b)|[Cc]lick|the (?:arrow|beacon|icon|prompt) (?:shows|points|leads|marks))\b/;

const LABEL = /^(?:[A-Z][\w'’-]*(?: [\w'’-]+){0,5}: [A-Z]|[Ss]tep \d\b)/;

const ADDRESS = /(?:^|[.!?] )(?:greetings|hail|well,? well|hello there|hey there|ahoy|psst|listen up|listen well)\b|(?:^|[.!?] )ah,|(?:^|, )(?:travell?er|adventurer|stranger|wanderer|hero|young one|little one|dear (?:friend|child|one))\b/i;

const WELCOME = /(?:^|[.!?] )(?:(?:well|oh|so|ah|hey),? )?(?:look (?:who|what)(?:['’]s| is| \w+ed\b)|(?:you['’]re|you are) (?:still )?(?:alive|breathing)\b)|\bstill breathing\b/i;

const CONFIDES = /(?<!, )\bI(?:['’]m| am| feel) (?:(?:so|very|really|just|still|too|only|quite|a little|now) )*(?:afraid|scared|angry|ashamed|shaking|sad|furious|terrified|heartbroken|frightened|trembling|lonely|jealous)\b(?! (?:that|not|so|I|we|you|it|there|he|she|they|the|this|my|your|nobody|no one)\b)/i;

const PLEA = /\b(?:I['’]m begging you|I beg you\b|after (?:everything|all) (?:that )?(?:I|we)(?:['’]ve)? (?:did|done|gave|given|offered)|(?:and |but )?I trusted you\b|I gave you everything\b|don['’]t make me (?:kill|shoot|hurt|fight|do (?:this|it))|(?:you|we) were (?:once )?(?:like )?(?:a |my )?(?:friends?|brothers?|sons?|daughters?|family)(?: to me)?[.!]|the only (?:man|woman|person|one|friend) (?:who|I) ever)/i;

const MOOD = /\b(?:(?<!\b(?:when|if|unless|until|because) )something (?:\w+ )?(?:waits?|stirs?|hates?|moves?|hunts?|wakes?|breathes?|is (?:waiting|coming|out there|hungry|awake|wrong))|something out there|(?:the |a )?(?:dark(?:ness)?|night|cold|silence|storm|sea|forest|fog|wind|mountain|deep|ice) (?:is (?:hungry|waiting|listening|alive|watching|awake|angry)|waits?|hungers?|listens?|watches|hates?|remembers?|wants)|roars? (?:awake|alive|to life)|(?:the )?(?:words?|light|song|truth) (?:reach(?:es)?|finds?|touch(?:es)?) (?:it|him|her|them)|another [\w'’ ]+ (?:goes dark|falls silent|goes out|fades|is lost)|^(every|no|all|each) [\w'’ ]{3,24}[.!] \1 [\w'’ ]{3,24}[.!]?$)/i;

const STOCK = /\b(?:ancient|mysterious|mystical|whispers?|echo(?:es|ing)?|shadows? (?:of|lurk|gather|fall|grow|stir)|in the shadows|darkness (?:falls|rises|gathers|spreads|awaits)|destiny|(?:the |our |your )fate|realms?|awaits?|beckons?|embark|your journey|unravel|secrets? (?:lie|lurk|await)|lurks?|looms?|never sleeps|rain[- ]slicked|nothing is (?:what|as) it seems|brave (?:hero|soul|one|travell?er|adventurer)|legend(?:s|ary)? (?:say|tell|speak|has it)|once upon|evil forces|forces of (?:evil|darkness)|perilous|treacherous|untold|unspeakable|fabled|forgotten (?:land|realm|age|times?)|chosen one|only you can|hope (?:rests|lies)|in these parts|mark my words|heed (?:my|this|the))\b/i;

const LIST_ITEM = "(?:(?:a|an|the|no|my|your|his|her|our|their|some|more) )?(?!(?:i|you|he|she|we|they|it|then|but|so|if|yes|no|well|and|or|now|please|sorry|come|go|two|three|four|five|six|seven|eight|nine|ten)\\b)[\\w'’-]+(?: [\\w'’-]+)?";
const TRIAD = new RegExp(`(?:^|\\s)${LIST_ITEM}, ${LIST_ITEM},? (?:and|or) ${LIST_ITEM}[.!?]?$`, "i");

const COUNT_NOUNS = "horse|mare|mule|coach|wagon|cart|stable|barn|sheriff|deputy|posse|bridge|gate|door|road|train|engine|van|truck|car|boat|ferry|ship|skiff|barge|dock|pier|harbou?r|crane|warehouse|shop|store|garage|bank|safe|vault|ledger|key|lock|law|crowd|crew|gang|boss|guard|captain|baker|butcher|doctor|cop|patrol|watch|tower|lamp|lantern|pump|generator|fuse|valve|river|well|mine|shaft|tunnel|camp|fort|wall|fence|roof|house|cabin|hut|inn|saloon|bar|kitchen|oven|bell|clock|map|letter|parcel|package|crate|barrel|box|strongbox|chest|gun|rifle|pistol|cannon|bow|sword|hammer|axe|pick|rope|net|anchor|dog|cat|goat|bull|wolf|bear|dragon|queen|king|baron|mayor|judge|witness|courier|driver|pilot|sister|brother|boy|girl|kid|job|deal|bounty|debt|price|road|trail|storm|tide|storehouse|office|station|plane|drone|robot|alarm|signal|radio|phone";
const DROPPED = new RegExp(`(?:^|[.!?] )(?:old |new |whole |last |next )?(?:${COUNT_NOUNS})(?:['’]s(?= (?:a |an |the |still |not |already |yours|mine|ours|out|gone|got|in|on|off|been|at|here|there|fed|open|shut|closed|locked|dead|late|down|up|short|empty|full|full|coming|waiting|running|leaving|watching))| (?:is|isn['’]t|was|wasn['’]t|has|hasn['’]t|had|will|won['’]t|can|can['’]t|does|doesn['’]t|needs|wants|carries|leaves|runs|pays|sells|loses|owns|hides|holds|costs|keeps|takes|goes|comes|opens|closes|stays|sits|stands|still|rides|knows|moves|burns|works|falls|rolls|just|only|never)\\b)`, "i");

const BARE_VERBS = "get|take|miss|lose|bring|find|win|skip|cross|help|free|burn|steal|buy|sell|pay|fetch|kill|beat|stop|leave|stay|run|hide|move|break|fix|build|hold|keep|give|hand|show|catch|follow|touch|try|come|go|ride|drive|shoot|hit|cut|drop|open|close|make|do|save|spend|sleep|wait|talk|ask|tell|climb|jump|swim|cook|feed|plant|dig|light|ring|scratch|dent|lie|cheat|wake|warn|watch";
const SPLICE = new RegExp(`(?:^|[.!?] )(?:${BARE_VERBS})\\b(?! (?:on|a minute|a second|a moment|that|in)\\b[^,]{0,10},| (?:me|us)?,)[^,.!?;:]{0,48}, (?!and\\b|or\\b|but\\b|so\\b|then\\b|please\\b|will\\b|would\\b|if\\b|when\\b|while\\b|before\\b|after\\b|because\\b|until\\b|unless\\b|though\\b|not\\b|which\\b|who\\b|where\\b|as\\b|too\\b|the same\\b|will you\\b|won['’]t you\\b|at least\\b|at (?:the )?most\\b|it['’]s\\b|it is\\b|i['’](?:m|d|ve)\\b|i (?:do|don['’]t|can|cannot|can['’]t|think|was|have|heard|saw)\\b)(?:(?:i|you|he|she|we|they|it|name|the|my|your|his|her|no|get|lose|win|keep|collect|earn|pay|find|take|stay|go|die|live|[\\w'’]+ (?:pays|loses|gets|wins|dies|hears|knows|goes|walks|runs|falls|burns))\\b)[^,.!?;:]{0,32}[.!?]?(?= |$)`, "i");

const CONTRAST = [
  /\b(?:not just|not only|more than just|isn['’]?t just|is not just|not merely|no mere|less an? [\w'’-]+ than|nothing more than|nothing less than)\b/i,
  /\b(?:is|are|was|were|it['’]s|that['’]s|this is|he['’]s|she['’]s|they['’]re|i['’]m|you['’]re) not (?:an? |the |about |for |my |your )?[^.,;!?]{1,40}[.,;] ?(?!that['’]s (?:why|when|where|how|all|what)\b)(?:it|that|this|he|she|they|i|you)(?:['’]s|['’]re|['’]m| is| are| was| were| am)\b/i,
  /\b(?:isn|aren|wasn|weren)['’]t (?:an? |the |about |for |my |your )?[^.,;!?]{1,40}[.,;] ?(?!that['’]s (?:why|when|where|how|all|what)\b)(?:it|that|this|he|she|they|i|you)(?:['’]s|['’]re|['’]m| is| are| was| were| am)\b/i,
  /\bnot (?!really\b|sure\b|yet\b)(?:an? |the |for |by |about |from |with )?[\w'’ -]{2,30}, but (?!i\b|we\b|you\b|he\b|she\b|they\b|it\b|don|that\b|there\b|my\b|then\b)(?:an? |the |for |by |about |from |with )?\w+/i,
  /(?:^|[.!?] )(?:no|not) [\w'’ -]{2,24}[,.] (?:no|not) [\w'’ -]{2,24}[,.]/i,
  /(?<!\bno), not (?:an? |the |my |your |his |her )?(?!yet\b|anymore\b|now\b|today\b|tonight\b|really\b|if\b|when\b|before\b|until\b|after\b|that\b|even\b|Name\b)[a-z][\w'’-]*(?: [a-z][\w'’-]*)?[.!]?$/,
  /(?:^|[.!?] )[^.!?]{2,40}['’ ](?:s|is|are|was|has|does|did|can|will|re) [^.!?]{2,24}[.!] [^.!?]{1,24}['’ ]?(?:isn['’]t|is not|['’]s not|aren['’]t|are not|wasn['’]t|doesn['’]t|didn['’]t|can['’]t|won['’]t|hasn['’]t|haven['’]t)[.!]$/i,
];

const NOT_ING = "evening|morning|interesting|king|ring|string|thing|something|anything|nothing|everything|spring|wing|sing|bring|during|including|according|being|building|ceiling|clothing|wedding|sibling|pudding|lightning|shilling|sterling|herring|bearing|railing|landing|crossing|warning|meeting|painting|depending|considering|going|assuming|speaking|looking|thinking|gambling|fishing|hunting|mining|shipping|farming|wing|sling|cling|swing|sting|darling";
const TACKED = new RegExp(`, (?:(?:thus|thereby|further|also|always|\\w+ly) )?(?!(?:${NOT_ING})\\b)[a-z]+ing\\b(?![^.!?]*\\b(?:would|could|will|can|may|might|is|was|are|were)\\b)[^,.!?]*[.!?]?$`, "i");

const SIGNIFICANCE = /\b(?:(?:is|as|stands? as|serves? as|was) (?:a )?(?:testament|reminder|symbol)|testament to|(?:pivotal|crucial|vital|defining|key) (?:role|moment|part|point)|turning point|sets? the stage|marks? (?:a|the) (?:new |real |true )?(?:beginning|end|shift|start|turning|moment|chapter)|changes? everything|changed everything|(?:nothing|everything) will (?:ever )?be the same|never be the same|legacy|indelible|deeply rooted|what (?:it|this|that) (?:really )?means|more than (?:a|an) (?:\w+)[.;,] ?(?:it|he|she|they)|at what (?:cost|price)|everything (?:hangs|depends|rests) on|the stakes|worth fighting for|bigger than (?:you|me|us|both)|the heart of (?:it|the matter|the story)|a new (?:era|chapter|dawn))\b/i;

const COPULA = /\b(?:serv(?:es|ed|ing) as|stand(?:s|ing)? as|stood as|function(?:s|ed)? as|operate(?:s|d)? as|act(?:s|ed) as|represent(?:s|ed) an?|boast(?:s|ed|ing)?|featur(?:es|ed|ing) an?|holds? the distinction|is home to|plays? host to)\b/i;

const VOCABULARY = /\b(?:additionally|align(?:s|ed)? with|bolster(?:s|ed)?|crucial|deep dive|delv(?:e|es|ed|ing)|emphasi[sz](?:e|es|ed|ing)|enduring|enhanc(?:e|es|ed|ing)|foster(?:s|ed|ing)|garner(?:s|ed)?|interplay|intricate|intricac(?:y|ies)|meticulous(?:ly)?|pivotal|robust|showcas(?:e|es|ed|ing)|tapestry|testament|underscor(?:e|es|ed|ing)|vibrant|nestled|renowned|groundbreaking|seamless(?:ly)?|immersive|myriad|plethora|multifaceted|ever-(?:changing|evolving|present|growing)|elevat(?:e|es|ed) (?:your|the)|unleash(?:es|ed)?|unlock(?:s)? (?:your|the) (?:potential|secrets?|power)|harness(?:es|ed)? the|navigat(?:e|es|ing) (?:the|a) (?:complex|challeng|treacherous|world)|rich (?:history|heritage|culture|lore)|diverse (?:array|range)|valuable insights?|resonat(?:e|es|ed) with|evolving landscape|bustling|breathtaking|captivat(?:e|es|ing)|beacon of|dance of|symphony of|labyrinth(?:ine)? of|a sense of|cutting-edge|game-chang(?:er|ing))\b/i;

const MORE_STOCK = /\b(?:the (?:city|town|sea|desert|forest|night|road|river|tide|house|dead|machine|street|streets|past|land) (?:remembers|forgets|never forgets|forgives|keeps (?:its|her|his) (?:own )?(?:secrets?|dead|counsel)|knows|decides|takes what|listens|provides|calls|has (?:other|its own) (?:ideas|plans|rules))|old habits|blood money|loose ends?|a ghost of|ghosts? of (?:the|my|your|his|her)|price on your head|on borrowed time|wrong side of|smells? (?:of|like) (?:trouble|rain and|ozone|money)|trouble (?:finds|follows|with a)|some (?:doors|debts|things|secrets|roads|places|men) (?:are|don['’]t|never|can['’]t|should|stay) [\w'’ ]{0,24}[.!]$|dead men|last (?:hope|stand)|when the (?:dust|smoke) settles|blood in the water)(?:\b|$)/i;

const QUIP = [
  /\b(?:a )?(\w{4,})s? (?:is|are) (?:a |an )?\1s?\b/i,
  /\b(?:deal['’]s a deal|debt['’]s a debt|rules are rules|business is business|no hard feelings|nothing personal|don['’]t (?:hold your breath|get used to it|make me regret (?:it|this)|spend it all|thank me yet|quit your day job)|you (?:break|scratch|bend) it,? you (?:buy|bought|own|pay)|your funeral|famous last words|works? every time|that['’]s (?:the )?(?:easy|hard|fun|funny) part|(?:easy|hard) part['’]s (?:over|done)|fix both|correct that|so there['’]s that|make of that what you will|take it or leave it|can['’]t put a price on|time is money|tick,? tock|welcome to the (?:club|neighbou?rhood|party|family))\b/i,
  /\b(?:the|my|your|his|her|that|this) (?:[\w'’-]+ )?[\w'’-]+ (?:has|have|had) (?:noticed|opinions|other ideas|other plans|a mind of (?:its|his|her|their) own|a temper|feelings|(?:a )?(?:long|good) memor(?:y|ies)|seen better days)\b/i,
  /\b(?:doesn['’]t|don['’]t|won['’]t|never) (?:forgive|bite|lie|judge|sleep|ask questions|argue|care who)[.!]?$/i,
  /\bthe [\w'’ -]{3,24} is the (?:dangerous|expensive|hard|easy|difficult|honest|polite|quiet|good|bad|friendly) (?:part|one)\b/i,
  /\bbites?[.!]?$/i,
  /(?:^|[.!?] )(?:cute|clever|charming|adorable|funny|figures|typical|fine|shame|pity|noted)[.](?: |$)/i,
];

const SETUP = /(?:\bhere['’]s the (?:thing|catch|deal|kicker|problem|truth|twist)\b|\b(?:the (?:catch|result|problem|trick|twist|best part|worst part|answer|truth)|and the (?:catch|kicker|best part|worst part))\? |\bbut here['’]s\b|\bmake no mistake\b|\blet that sink in\b|\bthink of it as\b|\bone thing['’]?s? (?:is )?(?:certain|clear|for sure)\b|\bwhat if i told you\b|\bthe truth is[,:]|\b(?:word|rumou?r) (?:is|has it|on the street)\b)/i;

const HOLLOW = /\b(?:as you know|needless to say|to be honest|it(?:['’]s| is) (?:important|worth) (?:to note|noting|to remember|remembering)|important to (?:note|remember)|at the end of the day|when all is said and done|in conclusion|in summary|overall,|i hope this helps|let me know if|would you like me to|as an ai|both [\w'’-]+ and [\w'’-]+ alike|a whole new|like never before|in ways you never|you never know what)\b/i;

const PUNCHY_DASH = /\s[—–]\s|[^\d\s][—–][^\d\s]/;

const AUX = /\b(?:is|are|was|were|am|be|been|has|have|had|do|does|did|will|would|can|could|should|shall|may|might|must|let|got|get|gets|go|goes|went|gone|come|comes|came|know|knows|knew|want|wants|need|needs|pay|pays|paid|say|says|said|see|sees|saw|take|takes|took|make|makes|made|keep|keeps|kept|leave|leaves|left|give|gives|gave|find|finds|found|tell|tells|told|think|thinks|thought|bring|brings|brought|run|runs|ran|put|puts|look|looks|sell|sells|sold|buy|buys|bought|lose|loses|lost|hold|holds|held|ask|asks|stay|stays|stand|stands|stood|sit|sits|sat|owe|owes|work|works|use|uses|try|tries|cost|costs|hear|hears|heard|help|helps|stop|stops|wait|waits|watch|watches|write|writes|wrote|turn|turns|move|moves|call|calls|start|starts|open|opens|close|closes|break|breaks|broke|burn|burns|feed|feeds|fed|follow|follows|guard|guards|hide|hides|hid|ride|rides|rode|shoot|shoots|shot|sleep|sleeps|slept|steal|steals|stole|carry|carries|win|wins|won|beat|beats|kill|kills|die|dies|live|lives|love|loves|hate|hates|like|likes|meet|meets|met|send|sends|sent|show|shows|talk|talks|drive|drives|drove|walk|walks|eat|eats|ate|drink|drinks|drank|fix|fixes|build|builds|built|mind|mean|means|meant|thank|thanks|sorry|yes|no|please|heal|heals|raise|raises|reload|reloads|lead|leads|led|fall|falls|fell|cut|cuts|catch|caught|hang|hangs|hung|count|counts|check|checks|read|reads|remember|forget|forgot|swear|promise|bet|reckon|suppose|hope|wish|believe|fight|fights|fought|throw|throws|threw)\b/i;
const VERBLIKE = /['’](?:s|re|ll|ve|m|d|t)\b|\b\w{3,}(?:ed|ing)\b/i;
const NOUN_FIRST = /^(?:another|no|just|only|one more|the|an?|my|your|our|his|her|same|such)\b/i;
const HAS_SUBJECT = /\b(?:i|you|we|they|he|she|it|this|these|those|that|there|who)\b|\b[a-z]{3,}s\b/i;
const verbless = (s: string) => NOUN_FIRST.test(s) && !HAS_SUBJECT.test(s) && !AUX.test(s) && !VERBLIKE.test(s);

const ASIDE = /^(?:come on|let['’]s go|good|great|thanks|thank you|please|yes|yeah|no|nope|sorry|well|right|ok|okay|hello|hi|hey|morning|evening|goodnight|goodbye|bye|wait|look|listen|sure|true|good morning|good evening|name|there you are|come in|sit down|excuse me|pardon|all right|alright|oh no|oh|go on|not yet|never mind)\b[^.!?]{0,14}[.!?]*$/i;

function clipped(text: string): string | null {
  const parts = splitSentences(text).filter((s) => !ASIDE.test(s) && !/\?["”’)]*$/.test(s));
  if (parts.length < 2) return null;
  for (let i = 0; i + 1 < parts.length; i++) {
    const [a, b] = [wordCount(parts[i]!), wordCount(parts[i + 1]!)];
    if (a + b <= 7 && a <= 4 && b <= 4 && a + b >= 3) return `${parts[i]} ${parts[i + 1]}`;
  }
  return null;
}

export interface SignHit {
  sign: Sign;
  match: string;
}

export interface SignOptions {
  names?: readonly string[];
  spoken?: boolean;
}

export function signsIn(text: string, opts: SignOptions = {}): SignHit[] {
  if (!text.trim()) return [];
  const masked = maskTextNames(text, opts.names ?? []);
  const out: SignHit[] = [];
  const add = (sign: Sign, match: string | null | undefined) => { if (match && !out.some((h) => h.sign === sign)) out.push({ sign, match: match.trim() }); };
  const parts = splitSentences(masked);
  add("must", MUST.exec(masked)?.[0]);
  add("feeling", FEELING.exec(masked)?.[0]);
  add("screen", SCREEN.exec(masked)?.[0]);
  add("label", LABEL.exec(masked)?.[0]);
  add("address", ADDRESS.exec(masked)?.[0]);
  add("exclaim", /!.*!.*!|!!/.exec(masked)?.[0]);
  add("address", WELCOME.exec(masked)?.[0]);
  add("stock", STOCK.exec(masked)?.[0]);
  if (opts.spoken !== false) {
    add("confides", CONFIDES.exec(masked)?.[0]);
    add("plea", PLEA.exec(masked)?.[0]);
  } else add("mood", MOOD.exec(masked)?.[0]);
  for (const s of parts) add("triad", TRIAD.exec(s)?.[0]);
  add("clipped", clipped(masked));
  add("splice", SPLICE.exec(masked)?.[0]);
  if (opts.spoken !== false) {
    add("dropped", DROPPED.exec(masked)?.[0]);
    if (opts.spoken && wordCount(masked) >= 4 && !/\?["”’)]*$/.test(masked) && parts.every(verbless)) add("verbless", masked);
  }
  for (const re of CONTRAST) add("contrast", re.exec(masked)?.[0]);
  for (const s of parts) add("tacked", TACKED.exec(s)?.[0]);
  add("significance", SIGNIFICANCE.exec(masked)?.[0]);
  add("copula", COPULA.exec(masked)?.[0]);
  add("vocabulary", VOCABULARY.exec(masked)?.[0]);
  add("stock", MORE_STOCK.exec(masked)?.[0]);
  for (const re of QUIP) add("quip", re.exec(masked)?.[0]);
  add("setup", SETUP.exec(masked)?.[0]);
  add("hollow", HOLLOW.exec(masked)?.[0]);
  add("dash", PUNCHY_DASH.exec(masked)?.[0]);
  return out;
}

export const signsMessage = (hits: readonly SignHit[]): string => hits.map((h) => `${SIGN_MEANS[h.sign].is} ("${h.match}")`).join("; ");
export const signsHint = (hits: readonly SignHit[]): string => [...new Set(hits.map((h) => SIGN_MEANS[h.sign].instead))].join(" ");

const OVERUSED_GIVEN = "Ada|Aldric|Alaric|Aria|Ash|Bram|Bramble|Cassian|Corin|Dot|Elara|Elena|Eldrin|Ember|Fen|Finn|Gus|Hazel|Hollis|Ines|Isolde|Juno|Kael|Kai|Kit|Lena|Lila|Lira|Lyra|Mabel|Mags|Mara|Marla|Maya|Mira|Moss|Nell|Nico|Nib|Nyx|Odile|Orin|Pell|Pip|Quill|Rook|Rosa|Rowan|Sable|Sarah|Sela|Selene|Seraphina|Silas|Tallow|Tamsin|Tess|Tilly|Tock|Vex|Vic|Wick|Wren|Zara|Zephyr";
const OVERUSED_FAMILY = "Ashby|Ashford|Blackwood|Calloway|Chen|Cole|Crane|Dunn|Hale|Halloway|Harlan|Hawthorne|Holt|Kade|Kane|Kell|Kessler|Marlowe|Mercer|Moreno|Moss|Pike|Quill|Ravenscroft|Reyes|Rook|Ruiz|Sterling|Stone|Thorn|Thorne|Vale|Vance|Vane|Varga|Vega|Voss|Whitlock|Winters";
const GIVEN = new Set(OVERUSED_GIVEN.toLowerCase().split("|"));
const FAMILY = new Set(OVERUSED_FAMILY.toLowerCase().split("|"));

const HONORIFIC = /^(?:the|old|captain|sheriff|dr\.?|doctor|mr\.?|mrs\.?|ms\.?|ma|pa|uncle|auntie|aunt|grandma|granny|grandpa|professor|sister|brother|father|mother|lady|lord|baron|sir|madame?|detective|inspector|sergeant|chief)\s+/i;

export function overusedName(name: string): string {
  const parts = name.trim().replace(HONORIFIC, "").split(/\s+/).map((w) => w.replace(/['’]s$/, ""));
  return parts.find((w, i) => (i === 0 && GIVEN.has(w.toLowerCase())) || ((i > 0 || parts.length === 1) && FAMILY.has(w.toLowerCase()))) ?? "";
}

const SENTENCE_TITLE = new RegExp(`^(?!(?:${BARE_VERBS}|rob|rescue|escort|deliver|race|defeat|destroy|collect|chase|save|clear|reach|return|meet)\\b)(?!.* (?:who|that|nobody|which) \\w+)[\\w'’-]+ .*\\b(?:is|are|was|were|has|have|had|wants?|needs?|knows?|owes?|both|can|cannot|can['’]t|will|won['’]t|must|isn['’]t|aren['’]t|don['’]t|didn['’]t|took|stole|killed)\\b`, "i");

const TITLE_SHAPES: readonly (readonly [string, RegExp])[] = [
  ["the last something", /^(?:the )?last \w+/i],
  ["something of your own", /\bof (?:your|my|his|her|our|their) own$/i],
  ["who does something", /^(?:who|whose|what) \w+/i],
  ["a something for a someone", /^an? [\w'’-]+ (?:for|and) an? [\w'’-]+$/i],
  ["the price of something", /^the (?:price|cost|weight|edge|heart|end|shape|sound|taste|art|way) of\b/i],
  ["no something, no something", /^no \w+,? no \w+$/i],
  ["ash, embers, shadows and echoes", /\b(?:blood|ash(?:es)?|embers?|shadows?|echo(?:es)?|whispers?|hollow|requiem|reckoning|legacy|awakening)\b/i],
  ["a whole sentence", SENTENCE_TITLE],
  ["the player's choice put as an order", /^(?:make .+ (?:choose|decide)|(?:choose|decide) (?:who|what|which|how|between|whether)\b.*)$/i],
  ["a stock phrase", /^(?:old|new|dead|bad|good|cold|hot|loose|easy|dirty|clean) (?:debts?|habits?|friends?|ends?|hands?|blood|money|news|trails?|cash|iron|steel|start|slate)$/i],
];

export function overusedTitle(title: string): string {
  return TITLE_SHAPES.find(([, re]) => re.test(title.trim()))?.[0] ?? "";
}

const FILLER = new Set("a an the of for to and or in on with your my some this that is it used use good simple small old item thing kind one made".split(" "));
const stems = (text: string) => text.toLowerCase().replace(/['’]s\b/g, "").replace(/[^a-z0-9 ]+/g, " ").split(/\s+/)
  .filter((w) => w && !FILLER.has(w)).map((w) => w.replace(/(?:ing|ed|es|s)$/, "").replace(/e$/, ""));

export function restatesName(name: string, text: string): boolean {
  if (!text.trim()) return false;
  const known = new Set(stems(name));
  return stems(text).every((w) => known.has(w));
}

export const RHYTHM = { least: 12, stings: 0.2, choppy: 0.34 } as const;

export interface Rhythm {
  lines: number;
  stings: number[];
  choppy: number[];
}

export function rhythmOf(lines: readonly string[]): Rhythm {
  const stings: number[] = [];
  const choppy: number[] = [];
  lines.forEach((l, i) => {
    const counts = splitSentences(l).map(wordCount);
    if (counts.length < 2) return;
    if (counts[counts.length - 1]! <= 4) stings.push(i);
    if (counts.every((n) => n <= 7)) choppy.push(i);
  });
  return { lines: lines.length, stings, choppy };
}

const EVEN = { least: 12, single: 0.75, pair: 0.6 } as const;

export function tooEven(lines: readonly string[]): number[] {
  if (lines.length < EVEN.least) return [];
  const counts = lines.map((l) => splitSentences(l).length);
  const same = (n: number, share: number) => counts.flatMap((c, i) => (c === n ? [i] : [])).slice(Math.ceil(share * lines.length));
  return [...same(1, EVEN.single), ...same(2, EVEN.pair)].sort((a, b) => a - b);
}

const RETOLD = [{ shared: 4, share: 0.3 }, { shared: 3, share: 0.5 }] as const;
const HALF_RETOLD = [...RETOLD, { shared: 2, share: 0.65 }] as const;
const COMMON = new Set("the and for did does its may might must also there's that's let's have has had was were are been being not but they them their there here what when where who which that this those these from into onto over out off about after before again still just only even much more most some any all one two three can could would should will won't can't don't didn't wasn't isn't it's i'm i've i'd i'll you're you've you'd you'll he's she's they're we're we've get got go going come came say said tell told know knew think want need like make made take took give gave put see saw look back now then than too very because until while with without his her him she he our we us me my your you yours mine if so as by be do did does how why let much many every each other another same own way thing things something anything nothing somebody anybody nobody people day time".split(" "));

function facts(text: string, own: ReadonlySet<string>): Set<string> {
  return new Set(text.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]+/g, " ").split(/\s+/)
    .filter((w) => w.length > 2 && !COMMON.has(w) && !own.has(w.replace(/'s$/, ""))).map((w) => w.replace(/'s$/, "").replace(/(?:ing|ed|es|s)$/, "").replace(/e$/, "")));
}

export function retoldLines(lines: readonly string[], names: readonly string[] = [], rule: "sure" | "likely" = "sure"): number[] {
  const bars = rule === "sure" ? RETOLD : HALF_RETOLD;
  const own = new Set(names.flatMap((n) => n.toLowerCase().split(/\s+/)));
  const seen: Set<string>[] = [];
  return lines.flatMap((l, i) => {
    const mine = facts(l, own);
    const again = seen.some((before) => {
      const shared = [...mine].filter((w) => before.has(w)).length;
      return bars.some((r) => shared >= r.shared && shared / Math.max(1, Math.min(mine.size, before.size)) >= r.share);
    });
    seen.push(mine);
    return again ? [i] : [];
  });
}

const PHRASE = { words: 3, least: 4, share: 0.06 } as const;
const PLAIN_PHRASE = /^(?:i don't know|i want to|you want to|one of the|out of the|if you want|you need to|a lot of)$/;

export interface RepeatedPhrase {
  phrase: string;
  lines: number[];
}

export function repeatedPhrases(lines: readonly string[], names: readonly string[] = []): RepeatedPhrase[] {
  const own = new Set(names.flatMap((n) => n.toLowerCase().split(/\s+/)));
  const at = new Map<string, Set<number>>();
  lines.forEach((l, i) => {
    for (const s of splitSentences(l)) {
      const words = s.toLowerCase().replace(/[’]/g, "'").replace(/[^a-z0-9' ]+/g, " ").split(/\s+/).filter(Boolean);
      for (let k = 0; k + PHRASE.words <= words.length; k++) {
        const gram = words.slice(k, k + PHRASE.words);
        const phrase = gram.join(" ");
        if (gram.some((w) => own.has(w) && w !== "the") || PLAIN_PHRASE.test(phrase)) continue;
        at.set(phrase, (at.get(phrase) ?? new Set()).add(i));
      }
    }
  });
  const least = Math.max(PHRASE.least, Math.ceil(PHRASE.share * lines.length));
  return [...at].filter(([, rows]) => rows.size >= least).map(([phrase, rows]) => ({ phrase, lines: [...rows] })).sort((a, b) => b.lines.length - a.lines.length || (a.phrase < b.phrase ? -1 : 1));
}

export function beyondRhythm(lines: readonly string[]): number[] {
  const r = rhythmOf(lines);
  if (r.lines < RHYTHM.least) return [];
  const over = (rows: readonly number[], share: number) => rows.slice(Math.ceil(share * r.lines));
  return [...new Set([...over(r.stings, RHYTHM.stings), ...over(r.choppy, RHYTHM.choppy)])].sort((a, b) => a - b);
}
