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
  "The game's title is something one of its people would say out loud, such as a complaint or an excuse.",
  "The game's title is a job title or the name over a shop door, with one odd word in it.",
  "The game's title is an address, a route or a time of day that matters in it.",
  "The game's title is a plain description of the situation, as a neighbour would put it.",
  "The game's title is the sign on a door, a notice or the subject line of a letter.",
  "The game's title names the most ordinary object in the story.",
  "The game's title is an instruction somebody was given and has probably ignored.",
];

const MISSION_HABITS = [
  "Mission titles are mostly the object the job is about, with whose it is or what is wrong with it.",
  "Mission titles sound like items in a diary: a place, a time, a person to see.",
  "Mission titles are what the giver would shout across a yard to remind you.",
  "Mission titles are plain descriptions of what went wrong.",
  "Mission titles use a number, a day or an amount whenever the job has one.",
];

const FIRST_JOBS = [
  "The first person to ask for something has made a small mistake and is embarrassed about it.",
  "The first person to ask for something is doing it on behalf of somebody else who is too proud to ask.",
  "The first person to ask for something thinks the player is somebody else, and goes on asking anyway.",
  "The first person to ask for something is leaving soon and wants one thing settled before they go.",
  "The first person to ask for something is owed something small and has been fobbed off three times.",
  "The first person to ask for something is testing whether the player can be trusted with a bigger thing.",
  "The first person to ask for something has already tried it themselves, badly.",
];

const RIVALS = [
  "The main opponent believes they are fixing what the last person in charge ruined.",
  "The main opponent is polite, tired and has a budget to keep to.",
  "The main opponent used to work alongside someone the player likes.",
  "The main opponent inherited all this and is frightened of losing it.",
  "The main opponent keeps every promise, including the bad ones.",
  "The main opponent wants the same thing as the player, for a different person.",
];

export interface Variety {
  peoples: string[];
  given: string[];
  family: string[];
  place: string;
  title: string;
  missions: string;
  opening: string;
  rival: string;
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
  };
}

export function namePool(): string[] {
  return PEOPLES.flatMap((p) => [...list(p.given), ...list(p.family)]);
}

export function varietyBlock(seed: string): string {
  const v = dealVariety(seed);
  return [
    "# Names and habits dealt to this game",
    "Every game gets a different hand, so that ours stop sounding alike. The creator's own words always win: keep any name, place or title they gave, and if their idea is set in a particular time or place, choose names from there instead of these.",
    `- People: this town has families from several places. First names to choose from: ${v.given.join(", ")}. Surnames to choose from: ${v.family.join(", ")}. Use some of them, mix them freely, and call animals, robots and creatures something that suits what they are. If you need another name, pick one as ordinary and as particular as these.`,
    `- Places: ${v.place}`,
    `- Title: ${v.title}`,
    `- Missions and quests: ${v.missions}`,
    `- Opening: ${v.opening}`,
    `- Opponent: ${v.rival}`,
    "Treat each habit as a leaning and break it wherever the idea wants something else. Never mention it.",
  ].join("\n");
}
