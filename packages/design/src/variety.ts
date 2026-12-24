const PEOPLES: readonly { id: string; given: string; family: string }[] = [
  { id: "West African", given: "Adaeze Kwame Folake Yaw Efua Chidi Ngozi Kofi Abena Tunde Bisi Emeka Akosua Sekou Aminata Ousmane", family: "Eze Boateng Adeyemi Mensah Okonkwo Diallo Asante Balogun Nwosu Traore Ofori Ogunleye" },
  { id: "Polish and Czech", given: "Zofia Bogdan Halina Tadeusz Jadwiga Ludvik Bozena Mirek Dorota Zbigniew Vlasta Radek Irena Kazimierz", family: "Nowicki Havel Wrona Kowalczyk Benes Sikora Dolezal Pawlak Zeman Grabowski Machacek" },
  { id: "Turkish", given: "Emine Orhan Nurten Tarik Aylin Cemal Gulsum Hasan Fatma Yilmaz Sevgi Kemal", family: "Aksoy Demirel Karaca Ozturk Yildiz Sahin Polat Erdem Tuncer" },
  { id: "South Asian", given: "Farida Ramesh Sunita Iqbal Lakshmi Prakash Shirin Devan Nasreen Harish Meena Anwar Gopal Rukhsana", family: "Chaudhry Pillai Bhatt Siddiqui Fernando Kulkarni Hossain Menon Rao Qureshi" },
  { id: "Scottish and Irish", given: "Eilidh Fergus Morag Callum Shona Dougal Siobhan Padraig Una Lorcan Mhairi Hamish", family: "Buchan Geddes Lafferty McAteer Sinclair Rafferty Gillespie Lennox Kinnear Tierney" },
  { id: "Portuguese and Brazilian", given: "Joaquim Lurdes Tiago Graca Benedito Fernanda Rui Conceicao Edson Marlene Vasco Ivone", family: "Teixeira Nogueira Barros Pacheco Figueira Brandao Lopes Quintela Moura" },
  { id: "Scandinavian", given: "Berit Halvor Solveig Torsten Gunnel Aksel Ragnhild Leif Birgitta Oddvar Inge Sigrun", family: "Lindqvist Haugen Dahl Nygaard Bergstrom Solberg Ekman Kvam Tollefsen" },
  { id: "Korean and Chinese", given: "Sooyeon Weiming Jiho Meiling Dongwook Xiulan Hyejin Guoqiang Minseo Yutong", family: "Bae Zhou Kwon Liang Seo Deng Noh Fang Yoon Tseng" },
  { id: "Greek and Balkan", given: "Despina Stavros Milena Goran Eleni Dragan Vesna Thanos Zorica Petros Ljuba", family: "Kostas Petrovic Galanis Jovanovic Manolas Babic Vlahos Horvat Stoyanov" },
  { id: "Mexican and Andean", given: "Chela Efrain Socorro Ramiro Yolanda Anselmo Lupe Baltazar Nayeli Wilmer Hortensia", family: "Zamudio Quispe Arreola Mamani Escobedo Villca Tejeda Huanca Olvera" },
  { id: "Middle Eastern", given: "Samira Bassam Leyla Farhad Huda Nabil Parvin Riad Mahnaz Walid Zeinab", family: "Haddad Najjar Rostami Khoury Sabbagh Tehrani Mansour Aziz" },
  { id: "Old English and Dutch", given: "Winifred Clive Beryl Geert Maureen Norman Hendrika Desmond Glenys Wout Doreen Trevor Joost", family: "Pickersgill Hoekstra Bagshaw Oldroyd Verbeek Clutterbuck Postma Tapper Entwistle Hibbert" },
  { id: "Filipino and Pacific", given: "Ligaya Sione Rodel Mele Corazon Tavita Bayani Losa Imelda Manu", family: "Magbanua Tupou Dimaculangan Fifita Salonga Leota Bautista Vaka" },
];

const PLACE_HABITS = [
  "Most places are called after whoever owns or built them, with a surname and what it is.",
  "Places are called after what used to be there, even though it has gone.",
  "Streets and districts have dull official names, and one of them has a nickname that people actually use.",
  "Places are called by what people do there, in the plainest words.",
  "Several places are called after their number, height or distance, because a surveyor named them.",
  "Places are called after small local events that somebody could still tell you about.",
  "Places have names in two languages that mean the same dull thing.",
];

const TITLE_HABITS = [
  "The game's title is something one of its people would say out loud at the worst moment of the story.",
  "The game's title is what people there call the player, or what they shout when the player turns up.",
  "The game's title is an address, a route or a time of day where the danger is.",
  "The game's title is a plain description of the trouble, as a neighbour would put it.",
  "The game's title is a warning somebody shouted or painted on a wall.",
  "The game's title names what everybody in the story is fighting over.",
  "The game's title is an instruction somebody was given and has probably ignored.",
];

const MISSION_HABITS = [
  "Mission titles are the name of who or what is in trouble, in two to four words.",
  "Mission titles say plainly what the player is about to do to the opponent, verb first.",
  "Mission titles are what people in the place call this job when they talk about it afterwards.",
  "Mission titles name the thing that is taken, burned, hidden or carried.",
  "Mission titles use a number, a day or an amount whenever the job has one.",
];

const FIRST_JOBS = [
  "The first person to ask for something caused the trouble and is ashamed of it.",
  "The first person to ask for something does not trust the player and has nobody else left.",
  "The first person to ask for something is hiding from the opponent while they ask.",
  "The first person to ask for something has just lost somebody and is angry about it.",
  "The first person to ask for something is lying about why, and it comes out later.",
  "The first person to ask for something saved the player once and is calling it in.",
  "The first person to ask for something already tried it themselves and got hurt.",
];

const RIVALS = [
  "The main opponent believes they saved this place, and that everybody owes them for it.",
  "The main opponent once gave the player an order, and the player did not carry it out.",
  "The main opponent used to stand beside somebody the player likes, and turned on them.",
  "The main opponent is frightened of losing what they took, and gets crueller as the player gets closer.",
  "The main opponent keeps every promise, including the terrible ones.",
  "The main opponent did the terrible thing for somebody they love.",
  "The main opponent has offered the player a job before and does not ask twice.",
];

const MANNERS = [
  "answers with a question when a plain answer would cost them something",
  "says one short thing and stops",
  "talks too much, changes direction halfway and has to be stopped",
  "gives orders, even to friends",
  "is formal and never shortens a word: I will, you are, do not",
  "boasts, and is probably lying",
  "is frightened and wants the talk to be over",
  "teases the player and is fond of them underneath",
  "is angry and says exactly who with",
  "bargains: every line offers something or wants something for it",
  "refuses first and gives in afterwards",
  "says we and us for everything, never I",
  "expects the worst and says it cheerfully",
  "speaks to the player as an equal who should already know better",
  "says the kind thing badly and the hard thing well",
  "corrects what people say, and is usually right",
  "answers a different question from the one that was asked",
  "calls people by the job they do",
  "apologises first, then says it anyway",
  "keeps score of who owes whom",
  "talks fast and forgets to finish",
  "grumbles, and helps anyway",
  "warns people off everything",
  "is tired of all this and says as little as will do",
  "flatters people who can be useful",
  "admits things nobody asked about",
  "talks as if the fight is already won",
] as const;

const OPPONENT_MANNERS = [
  "loses their temper and threatens somebody by name",
  "laughs at the player and calls them small",
  "talks about the player as if they were not in the room",
  "gives the player one last chance and means it",
  "makes an offer once and does not repeat it",
  "says flatly what they will do, with no manners at all",
  "gloats about what they have already taken",
  "keeps coming back to the one thing the player did to them",
  "says very little and gets to the threat at once",
  "is polite to the point of menace",
] as const;

export interface Variety {
  peoples: string[];
  given: string[];
  family: string[];
  place: string;
  title: string;
  missions: string;
  opening: string;
  rival: string;
  manners: string[];
  opponentManner: string;
}

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function dealer(seed: string) {
  let n = 0;
  const next = () => hash(`${seed}|${n++}`);
  return {
    one: <T>(xs: readonly T[]): T => xs[next() % xs.length]!,
    some: <T>(xs: readonly T[], k: number): T[] => {
      const left = [...xs];
      const out: T[] = [];
      while (out.length < k && left.length) out.push(left.splice(next() % left.length, 1)[0]!);
      return out;
    },
  };
}

const list = (words: string) => words.split(" ");

export function dealVariety(seed: string): Variety {
  const d = dealer(seed);
  const peoples = d.some(PEOPLES, 3);
  return {
    peoples: peoples.map((p) => p.id),
    given: peoples.flatMap((p) => d.some(list(p.given), 4)),
    family: peoples.flatMap((p) => d.some(list(p.family), 3)),
    place: d.one(PLACE_HABITS),
    title: d.one(TITLE_HABITS),
    missions: d.one(MISSION_HABITS),
    opening: d.one(FIRST_JOBS),
    rival: d.one(RIVALS),
    manners: d.some(MANNERS, 11),
    opponentManner: d.one(OPPONENT_MANNERS),
  };
}

export function namePool(): string[] {
  return PEOPLES.flatMap((p) => [...list(p.given), ...list(p.family)]);
}

const mannersLine = (v: Variety) => `- Ways of speaking: give each person the one that suits them, and no two people the same one. It is a tendency that shows in some of their lines, never a rule for all of them: ${v.manners.join("; ")}. The opponent has one of their own: ${v.opponentManner}.`;

export function castHand(seed: string): string {
  const v = dealVariety(seed);
  return [`- Opponent: ${v.rival}`, mannersLine(v)].join("\n");
}

export function varietyBlock(seed: string): string {
  const v = dealVariety(seed);
  return [
    "# Names and habits dealt to this game",
    "Every game gets a different hand, so that ours stop sounding alike. The creator's own words always win: keep any name, place or title they gave, and if their idea is set in a particular time or place, choose names from there instead of these.",
    `- People: this town has families from several places. First names to choose from: ${v.given.join(", ")}. Surnames to choose from: ${v.family.join(", ")}. Use some of them, mix them freely, and call animals, robots and creatures something that suits what they are. If you need another name, pick one as ordinary and as particular as these.`,
    `- Places: ${v.place}`,
    `- Title: ${v.title}`,
    `- Missions and quests: ${v.missions} That goes for about a third of them, and no two of the others share a shape.`,
    `- Opening: ${v.opening}`,
    `- Opponent: ${v.rival}`,
    mannersLine(v),
    "These habits are about names and words. The size of the story comes from the request. Break a habit wherever the idea wants something else, and never mention it.",
  ].join("\n");
}
