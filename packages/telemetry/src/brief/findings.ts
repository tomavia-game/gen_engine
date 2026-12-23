import { FINDING_KINDS, MESSAGE_POLICY, type BriefFinding, type BriefPlace, type FaultWord, type FindingKind } from "@gen/spec";
import { dict, getOwn } from "../aggregate/util";
import type { BriefCatalog, CatalogSource, CatalogStage } from "./catalog";
import { NO_SIGNALS, causeOf, type Signals } from "./causes";
import { endedAt, gotPast, type FallEvent, type ObjectiveFacts, type SessionFacts, type StuckEvent } from "./facts";
import { proveFor } from "./prove";
import { readFor } from "./read";
import { reproFor } from "./repro";
import { UNKNOWN, listed, median, num, percent, plain, plural, secondsText, tally, tallyText } from "./text";
import { BRIEF } from "./thresholds";

interface Hit {
  s: SessionFacts;
  o: ObjectiveFacts;
}

interface Draft {
  kind: FindingKind;
  id: string;
  key: string | null;
  sessions: SessionFacts[];
  hurt?: number;
  of: number;
  problem: string;
  title?: string;
  evidence: string[];
  place: BriefPlace;
  signals?: Partial<Signals>;
  endedOne?: boolean;
}

const NEVER_SERIOUS = new Set<FindingKind>(["unused", "transport", "slow", "lost"]);
const ENDS_A_PLAY = new Set<FindingKind>(["stall", "deaths", "boss", "fault"]);
const HOW_WORDS: Record<StuckEvent["how"], string> = {
  pushing: "pushing (holding a direction without moving)", idle: "idle (standing still)", circling: "circling in one small place",
  far: "far (moving about far from the target)", wander: "wander (moving without getting on)",
};
const GROUND = new Set(["hazard", "fall"]);
const CAUSE_WORDS: Record<string, string> = {
  hazard: "a hazard in the ground", fall: "a fall", law: "the law (an arrest)", need: "hunger or cold", time: "the time limit", unknown: "an unknown cause",
};

export function isSerious(kind: FindingKind, hurt: number, of: number, sessions: number, endedOne: boolean): boolean {
  if (NEVER_SERIOUS.has(kind) || hurt <= 0) return false;
  if (hurt >= BRIEF.seriousSessions && hurt >= of * BRIEF.seriousShare) return true;
  return sessions <= BRIEF.fewSessions && ENDS_A_PLAY.has(kind) && endedOne;
}

export function centre<T extends { x: number; y: number }>(points: readonly T[]): T | null {
  if (!points.length) return null;
  const mx = median(points.map((p) => p.x));
  const my = median(points.map((p) => p.y));
  return [...points].sort((a, b) => Math.hypot(a.x - mx, a.y - my) - Math.hypot(b.x - mx, b.y - my))[0]!;
}

export function densest<T extends { a: string; x: number; y: number }>(points: readonly T[], radius: number): { at: T; n: number } | null {
  const cells = new Map<string, T[]>();
  for (const p of points) {
    const key = `${p.a}|${Math.floor(p.x / radius)}|${Math.floor(p.y / radius)}`;
    const cell = cells.get(key);
    if (cell) cell.push(p);
    else cells.set(key, [p]);
  }
  const fullest = [...cells.values()].sort((a, b) => b.length - a.length)[0];
  const seed = fullest && centre(fullest);
  if (!seed) return null;
  const group = points.filter((q) => q.a === seed.a && Math.hypot(q.x - seed.x, q.y - seed.y) <= radius);
  return { at: centre(group)!, n: group.length };
}

export class FindingBuilder {
  constructor(readonly game: string, readonly sessions: readonly SessionFacts[], readonly catalog: BriefCatalog | null, readonly automated: boolean) {}

  build(): BriefFinding[] {
    const drafts = [
      ...this.perObjective(), ...this.bosses(), ...this.firstMinute(), ...this.faults(), ...this.performance(), ...this.unused(), ...this.transport(),
    ];
    return this.rank(drafts).map((d) => this.finish(d, drafts));
  }

  private serious(d: Draft): boolean {
    return !this.automated && isSerious(d.kind, d.hurt ?? d.sessions.length, d.of, this.sessions.length, !!d.endedOne);
  }

  private rank(drafts: Draft[]): Draft[] {
    const hurt = (d: Draft) => d.hurt ?? d.sessions.length;
    const sorted = [...drafts].sort((a, b) =>
      Number(this.serious(b)) - Number(this.serious(a)) || hurt(b) - hurt(a) || hurt(b) / Math.max(1, b.of) - hurt(a) / Math.max(1, a.of)
      || FINDING_KINDS.indexOf(a.kind) - FINDING_KINDS.indexOf(b.kind) || (a.id < b.id ? -1 : 1));
    const out: Draft[] = [];
    for (const d of sorted) {
      if (out.includes(d)) continue;
      if (d.kind === "quit") for (const r of sorted) if (!out.includes(r) && this.related(d, r)) out.push(r);
      out.push(d);
    }
    return out;
  }

  private related(quit: Draft, d: Draft): boolean {
    return d !== quit && quit.key !== null && d.key === quit.key && (d.kind === "stall" || d.kind === "deaths" || d.kind === "boss");
  }

  private finish(d: Draft, all: readonly Draft[]): BriefFinding {
    const hurt = d.hurt ?? d.sessions.length;
    const related = d.kind === "quit" ? all.filter((r) => this.related(d, r)) : [];
    const cause = causeOf({ ...NO_SIGNALS, ...d.signals, kind: d.kind });
    const first = related[0];
    const inherited = first && causeOf({ ...NO_SIGNALS, ...first.signals, kind: first.kind });
    const layout = this.layoutOf(d.place);
    const evidence = related.length ? [`The same objective has another finding (${listed(related.map((r) => `\`${r.id}\``))}). Fix that first, since it is the likely reason people left.`, ...d.evidence] : d.evidence;
    return {
      id: d.id, kind: d.kind, serious: this.serious(d), hurt, of: d.of, title: d.title ?? `${this.count(hurt, d.of)} ${d.problem}`, evidence, place: d.place,
      cause: inherited ? { where: inherited.where, why: [`Read \`${first.id}\`: people most likely left because of it.`, ...inherited.why] } : { where: cause.where, why: cause.why },
      read: first ? this.specPaths(d.place) : [...this.specPaths(d.place), ...readFor(d.kind, { open: !!this.catalog?.open, ...(d.place.objective ? { objective: d.place.objective } : {}), ...(layout ? { layout } : {}) })],
      repro: reproFor(this.game, d.kind, d.place),
      prove: first ? [`What \`${first.id}\` asks for: no proof of its own.`] : proveFor(d.kind, d.place, cause.where, this.botSeconds(d.key)),
      sessions: [...new Set(d.sessions.map((s) => s.id))].sort(),
    };
  }

  private count(hurt: number, of: number): string {
    return `${hurt} of ${of} ${of === 1 ? "session" : "sessions"}`;
  }

  private specPaths(p: BriefPlace): string[] {
    const region = p.region && this.catalog ? getOwn(this.catalog.regions, p.region)?.path : undefined;
    const paths = [p.specPath, p.subjectPath, region].filter((x): x is string => !!x);
    return paths.length ? [`the game's bundle: ${listed([...new Set(paths)].map((x) => `\`spec.${x}\``))}`] : [];
  }

  private layoutOf(p: BriefPlace): string | undefined {
    return p.region && this.catalog ? getOwn(this.catalog.regions, p.region)?.layout : undefined;
  }

  private stage(quest: string, stage: number): CatalogStage | undefined {
    return this.catalog ? getOwn(this.catalog.quests, quest)?.stages[stage] : undefined;
  }

  private source(id: string): CatalogSource | undefined {
    return this.catalog ? getOwn(this.catalog.sources, id) : undefined;
  }

  private botSeconds(key: string | null): number | null {
    const s = key ? getOwn(this.catalog?.bot?.stages, key.replace("#", ":")) : undefined;
    return s !== undefined && s > 0 ? s : null;
  }

  private stageName(o: Pick<ObjectiveFacts, "quest" | "stage" | "objective">): string {
    const st = this.stage(o.quest, o.stage);
    const text = plain(st?.text || (st?.targetName ? `${o.objective} ${st.targetName}` : ""), 80);
    const at = `quest ${o.quest}, stage ${o.stage}`;
    return text ? `'${text}' (${at})` : `a '${o.objective}' objective (${at})`;
  }

  private sourceName(id: string): string {
    if (CAUSE_WORDS[id]) return CAUSE_WORDS[id]!;
    const s = this.source(id);
    return s ? `${plain(s.name)} (${s.kind} \`${id}\`)` : `\`${id}\``;
  }

  private areaName(area: string): string {
    const region = this.catalog ? getOwn(this.catalog.areas, area)?.region : undefined;
    const name = region ? getOwn(this.catalog!.regions, region)?.name : undefined;
    return name ? `\`${area}\` (${plain(name)})` : `\`${area}\``;
  }

  private place(o: Pick<ObjectiveFacts, "quest" | "stage" | "objective"> | null, at?: { area: string; x?: number; y?: number } | null): BriefPlace {
    const st = o ? this.stage(o.quest, o.stage) : undefined;
    const area = at?.area ?? undefined;
    const region = (area && this.catalog ? getOwn(this.catalog.areas, area)?.region : "") || st?.region;
    const target = st?.target && this.catalog ? st.target : undefined;
    return {
      ...(o ? { quest: o.quest, stage: o.stage, objective: o.objective } : {}),
      ...(st ? { title: plain(st.text || st.targetName), specPath: st.path } : {}),
      ...(area ? { area } : {}), ...(region ? { region } : {}),
      ...(at?.x !== undefined && at.y !== undefined ? { x: at.x, y: at.y } : {}),
      ...(target ? { subject: target, ...(st!.targetPath ? { subjectPath: st!.targetPath } : {}) } : {}),
    };
  }

  private perObjective(): Draft[] {
    const groups = new Map<string, Hit[]>();
    for (const s of this.sessions) for (const o of s.objectives.values()) {
      const g = groups.get(o.key) ?? [];
      g.push({ s, o });
      groups.set(o.key, g);
    }
    const out: Draft[] = [];
    for (const reached of groups.values()) {
      const add = (hurts: (h: Hit) => boolean, make: (hits: Hit[], of: number) => Draft) => {
        const hits = reached.filter(hurts);
        if (hits.length) out.push(make(hits, reached.length));
      };
      const bot = this.botSeconds(reached[0]!.o.key);
      add(({ o }) => o.stuckSeconds >= BRIEF.stallSeconds, (h, of) => this.stall(h, of));
      add(({ o }) => o.falls.length >= BRIEF.deaths, (h, of) => this.deaths(h, of));
      add(({ o }) => o.fails >= BRIEF.missionFails || o.abandoned, (h, of) => this.mission(h, of));
      add(({ s, o }) => endedAt(s, o.key), (h, of) => this.quit(h, of));
      add(({ o }) => bot !== null && o.seconds !== null && o.seconds >= BRIEF.slowSeconds && o.seconds >= BRIEF.slowRatio * bot, (h, of) => this.slow(h, of, bot!));
      add(({ o }) => o.help + o.map >= BRIEF.lostOpens, (h, of) => this.lost(h, of));
    }
    return out;
  }

  private base(kind: FindingKind, hits: Hit[], of: number): Pick<Draft, "kind" | "id" | "key" | "sessions" | "of" | "endedOne"> {
    const o = hits[0]!.o;
    return { kind, id: `${kind}:${o.quest}:${o.stage}`, key: o.key, sessions: hits.map((h) => h.s), of, endedOne: hits.some((h) => endedAt(h.s, h.o.key)) };
  }

  private after(hits: Hit[]): string {
    const past = hits.filter((h) => gotPast(h.o)).length;
    const ended = hits.filter((h) => endedAt(h.s, h.o.key)).length;
    const other = hits.length - past - ended;
    return `Afterwards ${past} got past this objective and ${ended} ended the play there${other > 0 ? `; ${other} went on without finishing it` : ""}.`;
  }

  private stall(hits: Hit[], of: number): Draft {
    const o = hits[0]!.o;
    const spells = hits.flatMap((h) => h.o.stuck);
    const seconds = hits.map((h) => h.o.stuckSeconds);
    const area = tally(spells.map((e) => e.a))[0]![0];
    const here = spells.filter((e) => e.a === area);
    const at = centre(here)!;
    const guided = spells.filter((e) => e.gx !== undefined && e.gy !== undefined);
    const guideKeys = tally(guided.map((e) => `${e.ga ?? e.a}|${e.gx}|${e.gy}`));
    const g = guided.find((e) => `${e.ga ?? e.a}|${e.gx}|${e.gy}` === guideKeys[0]?.[0]);
    const elsewhere = guided.filter((e) => e.ga !== undefined && e.ga !== e.a).length;
    const local = guided.filter((e) => e.ga === undefined || e.ga === e.a);
    const distance = local.length ? median(local.map((e) => Math.hypot(e.gx! - e.x, e.gy! - e.y))) : null;
    const outside = guided.filter((e) => e.gout).length;
    const how = tally(spells.map((e) => e.how));
    const moving = spells.filter((e) => e.mv !== undefined).map((e) => e.mv!);
    const pressed = tally(spells.flatMap((e) => e.p ?? []));
    const share = (k: StuckEvent["how"]) => spells.filter((e) => e.how === k).length / spells.length;
    const evidence = [
      `Seconds without progress on this objective, per session: median ${num(median(seconds))}, longest ${num(Math.max(...seconds))}.`,
      `What they were doing, by spell: ${how.map(([k, n]) => `${HOW_WORDS[k]} ${n}`).join(", ")}.`,
    ];
    if (moving.length) evidence.push(`They held a direction for ${num(median(moving))}% of the time (median).`);
    evidence.push(pressed.length ? `Buttons pressed most, by spell: ${tallyText(pressed.slice(0, 4))}.` : "No button was recorded during the spells.");
    evidence.push(`They were around tile ${at.x},${at.y} in ${this.areaName(area)}${here.length < spells.length ? ` (${here.length} of ${spells.length} spells were in this area)` : ""}.`);
    const range = this.range(hits, area);
    if (range) evidence.push(range);
    if (g) {
      const same = guideKeys[0]![1];
      evidence.push(`The guide pointed at tile ${g.gx},${g.gy} in ${this.areaName(g.ga ?? g.a)} in ${same} of ${spells.length} spells${distance !== null ? `; the guide's target was ${num(distance)} tiles from the player (median)` : ""}${elsewhere ? `; in ${elsewhere} it was in another area` : ""}.`);
    } else evidence.push("The guide gave no place during these spells.");
    if (outside) evidence.push(`In ${outside} of ${spells.length} spells the guide's target lay outside the area's grid, where nobody can go; the tile given is the nearest one inside.`);
    evidence.push(...this.wordsHeld(), this.after(hits));
    const place = this.place(o, { area, x: at.x, y: at.y });
    if (g) place.guide = { x: g.gx!, y: g.gy!, area: g.ga ?? g.a };
    return {
      ...this.base("stall", hits, of), problem: `stalled for ${BRIEF.stallSeconds} seconds or more on ${this.stageName(o)}`, evidence, place,
      signals: {
        far: share("far"), pushing: share("pushing"), guided: guided.length > 0, elsewhere: guided.length ? elsewhere / guided.length : 0, guideDistance: distance,
        guideOutside: guided.length ? outside / guided.length : 0,
      },
    };
  }

  private wordsHeld(): string[] {
    const density = this.catalog?.density;
    if (!density || density === "full") return [];
    const wait = MESSAGE_POLICY[density].stall.line;
    return [`This game shows few words (text density \`${density}\`): the line that says where to go and the how-to line come up only after ${wait} seconds without progress. A trace holds the guide's target, not the words that were on the screen.`];
  }

  private range(hits: Hit[], area: string): string | null {
    const xs: number[] = [];
    const ys: number[] = [];
    for (const { s, o } of hits) {
      const from = o.stuck[0]!.t - o.stuck[0]!.dt;
      const to = o.lastTrouble;
      for (const p of s.path) {
        if (p.a !== area) continue;
        for (let i = 0; i + 2 < p.p.length; i += 3) if (p.p[i]! >= from && p.p[i]! <= to) xs.push(p.p[i + 1]!), ys.push(p.p[i + 2]!);
      }
    }
    if (xs.length < 3) return null;
    return `While stalled they covered tiles x ${Math.min(...xs)} to ${Math.max(...xs)}, y ${Math.min(...ys)} to ${Math.max(...ys)} of that area.`;
  }

  private damageOf(sessions: readonly SessionFacts[]): { rows: [string, number][]; total: number } {
    const sum = dict<number>();
    for (const s of new Set(sessions)) for (const [k, n] of Object.entries(s.damage)) sum[k] = (sum[k] ?? 0) + n;
    const rows = Object.entries(sum).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
    return { rows, total: rows.reduce((n, r) => n + r[1], 0) };
  }

  private tiersOf(src: CatalogSource, region: string | undefined): string | null {
    const tiers = Object.entries(src.tiers);
    if (!tiers.length) return null;
    const r = region && this.catalog ? getOwn(this.catalog.regions, region) : undefined;
    return `${plain(src.name)} has tiers (1 to 5) ${tallyText(tiers)}${r ? `; ${plain(r.name)} has difficulty ${r.difficulty} (1 to 10)` : ""}. Written at \`spec.${src.path}\`.`;
  }

  private deaths(hits: Hit[], of: number): Draft {
    const o = hits[0]!.o;
    const falls = hits.flatMap((h) => h.o.falls);
    const damage = this.damageOf(hits.map((h) => h.s));
    const leader = damage.rows[0];
    const leading = leader && leader[0] !== UNKNOWN && leader[1] >= damage.total * BRIEF.mostDamage ? leader[0] : null;
    const cause = (f: FallEvent) => (f.by !== UNKNOWN && (GROUND.has(f.by) || CAUSE_WORDS[f.by] || !this.catalog || this.source(f.by)) ? f.by : f.boss && f.boss !== UNKNOWN ? f.boss : leading ?? UNKNOWN);
    const by = tally(falls.map(cause));
    const inferred = falls.filter((f) => f.by === UNKNOWN && cause(f) !== UNKNOWN).length;
    const worst = densest(falls, BRIEF.onePlace)!;
    const ground = falls.filter((f) => GROUND.has(f.by));
    const pit = densest(ground, BRIEF.onePlace);
    const onePlace = !!pit && pit.n >= falls.length / 2;
    const known = by.flatMap(([k, n]) => {
      const src = this.source(k);
      return src ? [{ src, n }] : [];
    });
    const counted = known.filter((k) => k.n >= falls.length * BRIEF.sourceFalls);
    const picked = [...counted].sort((a, b) => b.src.tier - a.src.tier || b.n - a.n)[0] ?? known[0];
    const src = picked?.src;
    const place = this.place(o, { area: worst.at.a, x: worst.at.x, y: worst.at.y });
    if (src) (place.subject = src.id), (place.subjectPath = src.path);
    const where = (k: string, n: number) => {
      const own = densest(falls.filter((f) => cause(f) === k), BRIEF.onePlace)!;
      return n > 1 ? ` (${own.n} around tile ${own.at.x},${own.at.y}${own.at.a !== worst.at.a ? ` in ${this.areaName(own.at.a)}` : ""})` : "";
    };
    const evidence = [
      `Knock-downs on this objective, per session: median ${num(median(hits.map((h) => h.o.falls.length)))}, most ${Math.max(...hits.map((h) => h.o.falls.length))}.`,
      `Knocked down by: ${by.map(([k, n]) => `${this.sourceName(k)} ${n}${where(k, n)}`).join(", ")}.${inferred ? ` In ${inferred} the page did not name the source; it is taken from the fight or from the damage below.` : ""}`,
    ];
    if (damage.total > 0) evidence.push(`Share of all the damage these sessions took: ${damage.rows.slice(0, 4).map(([k, n]) => `${this.sourceName(k)} ${percent(n, damage.total)}`).join(", ")}.`);
    for (const k of (counted.length ? counted : known.slice(0, 1)).slice(0, BRIEF.sourcesShown)) {
      const tiers = this.tiersOf(k.src, place.region);
      if (tiers) evidence.push(tiers);
    }
    evidence.push(`The place with the most knock-downs: ${worst.n} of ${falls.length} around tile ${worst.at.x},${worst.at.y} in ${this.areaName(worst.at.a)}.`, this.after(hits));
    return {
      ...this.base("deaths", hits, of), problem: `were knocked down ${BRIEF.deaths} times or more on ${this.stageName(o)}`, evidence, place,
      signals: { ground: onePlace, sourceFalls: picked ? picked.n / falls.length : 0, ...this.sourceSignals(src, damage, place.region) },
    };
  }

  private sourceSignals(src: CatalogSource | undefined, damage: { rows: [string, number][]; total: number }, region: string | undefined): Partial<Signals> {
    if (!src) return {};
    const r = region && this.catalog ? getOwn(this.catalog.regions, region) : undefined;
    const dealt = damage.rows.find(([k]) => k === src.id)?.[1] ?? 0;
    return {
      source: { name: plain(src.name), kind: src.kind, tier: src.tier, ...(r ? { region: { name: plain(r.name), difficulty: r.difficulty } } : {}) },
      sourceShare: damage.total > 0 ? dealt / damage.total : 0,
      botAttempts: getOwn(this.catalog?.bot?.bosses, src.id)?.attempts ?? null,
    };
  }

  private bossStage(boss: string, seen: string | null): { quest: string; stage: number; objective: string } | null {
    for (const [quest, q] of Object.entries(this.catalog?.quests ?? {})) {
      const stage = q.stages.findIndex((s) => s.objective === "defeat" && s.ref === boss);
      if (stage >= 0) return { quest, stage, objective: "defeat" };
    }
    const o = seen ? this.sessions.map((s) => s.objectives.get(seen)).find(Boolean) : undefined;
    return o ? { quest: o.quest, stage: o.stage, objective: o.objective } : null;
  }

  private bosses(): Draft[] {
    const refs = [...new Set(this.sessions.flatMap((s) => [...s.bosses.keys()]))].sort();
    return refs.flatMap((ref): Draft[] => {
      const fought = this.sessions.filter((s) => s.bosses.has(ref));
      const hurt = fought.filter((s) => {
        const b = s.bosses.get(ref)!;
        return !b.won && (b.attempts >= BRIEF.bossTries || b.left);
      });
      if (!hurt.length) return [];
      const facts = hurt.map((s) => s.bosses.get(ref)!);
      const o = this.bossStage(ref, tally(facts.flatMap((f) => (f.at ? [f.at] : [])))[0]?.[0] ?? null);
      const src = this.source(ref);
      const falls = hurt.flatMap((s) => [...s.objectives.values()].flatMap((x) => x.falls.filter((f) => f.boss === ref || f.by === ref)));
      const at = centre(falls);
      const place = this.place(o, at ? { area: at.a, x: at.x, y: at.y } : null);
      if (!place.region && src?.regions[0]) place.region = src.regions[0];
      place.subject = ref;
      if (src) place.subjectPath = src.path;
      const damage = this.damageOf(hurt);
      const bot = getOwn(this.catalog?.bot?.bosses, ref);
      const evidence = [
        `Attempts per session: median ${num(median(facts.map((f) => f.attempts)))}, most ${Math.max(...facts.map((f) => f.attempts))}. ${facts.filter((f) => f.left).length} of ${facts.length} left the last fight.`,
        `The best attempts left the boss at ${num(median(facts.map((f) => f.bestHp)))}% health (median) and reached phase ${Math.max(...facts.map((f) => f.phase))}. A fight lasted ${secondsText(median(facts.map((f) => f.seconds / f.attempts)))}.`,
        bot ? `When the game was proved, the simulated player needed ${plural(bot.attempts, "attempt")} and ${secondsText(bot.seconds)}.` : "The bot's own numbers for this fight are not known.",
        `${fought.filter((s) => s.bosses.get(ref)!.won).length} of ${fought.length} sessions that fought it won.`,
      ];
      if (damage.total > 0) evidence.push(`Share of all the damage these sessions took: ${damage.rows.slice(0, 4).map(([k, n]) => `${this.sourceName(k)} ${percent(n, damage.total)}`).join(", ")}.`);
      const tiers = src && this.tiersOf(src, place.region);
      if (tiers) evidence.push(tiers);
      if (at) evidence.push(`Knock-downs were around tile ${at.x},${at.y} in ${this.areaName(at.a)}.`);
      const key = o ? `${o.quest}#${o.stage}` : null;
      return [{
        kind: "boss", id: `boss:${ref}`, key, sessions: hurt, of: fought.length, evidence, place,
        problem: `did not beat ${src ? plain(src.name) : `boss ${ref}`} after ${BRIEF.bossTries} attempts, or left the fight`,
        endedOne: hurt.some((s) => !s.won && (s.last === key || s.last === s.bosses.get(ref)!.at)),
        signals: this.sourceSignals(src, damage, place.region),
      }];
    });
  }

  private mission(hits: Hit[], of: number): Draft {
    const o = hits[0]!.o;
    const falls = hits.flatMap((h) => h.o.falls);
    const sum = (f: (h: Hit) => number) => hits.reduce((n, h) => n + f(h), 0);
    return {
      ...this.base("mission", hits, of), problem: `failed ${this.stageName(o)} twice or more, or gave the mission up after a fail`,
      evidence: [
        `In these sessions the stage failed ${plural(sum((h) => h.o.fails), "time")}, was tried again ${plural(sum((h) => h.o.retries), "time")} and was given up in ${plural(hits.filter((h) => h.o.abandoned).length, "session")}.`,
        ...(falls.length ? [`Knock-downs there: ${tally(falls.map((f) => f.by)).map(([k, n]) => `${this.sourceName(k)} ${n}`).join(", ")}.`] : []),
        this.after(hits),
      ],
      place: this.place(o, this.commonPlace(hits)),
    };
  }

  private commonPlace(hits: Hit[]): { area: string; x: number; y: number } | null {
    const points = hits.flatMap(({ s, o }) => {
      if (endedAt(s, o.key) && s.endPlace) return [s.endPlace];
      return [...o.falls, ...o.stuck].map((e) => ({ area: e.a, x: e.x, y: e.y }));
    });
    const area = tally(points.map((p) => p.area))[0]?.[0];
    return area === undefined ? null : centre(points.filter((p) => p.area === area));
  }

  private quit(hits: Hit[], of: number): Draft {
    const o = hits[0]!.o;
    const ends = tally(hits.map(({ s }) =>
      s.end === "lost" ? "the game was lost" : s.end === "fault" ? "a fault ended it" : s.how === "closed" ? "the page was closed" : s.how === "hidden" ? "the page was hidden and not opened again" : "the data stops without a goodbye"));
    const lastly = tally(hits.flatMap(({ s }) => (s.lastMinute.length ? s.lastMinute : ["nothing of note"])));
    const spent = hits.flatMap(({ s, o: x }) => (x.started !== null ? [Math.max(0, s.endTime - x.started)] : []));
    const at = this.commonPlace(hits);
    return {
      ...this.base("quit", hits, of), problem: `ended without a win on ${this.stageName(o)}`,
      evidence: [
        `How they ended: ${ends.map(([k, n]) => `${k} ${n}`).join(", ")}.`,
        `They had played ${secondsText(median(hits.map(({ s }) => s.played)))} (median)${spent.length ? `, the last ${secondsText(median(spent))} on this objective` : ""}.`,
        `In the last minute, by session: ${lastly.map(([k, n]) => `${k} ${n}`).join(", ")}.`,
        ...(at ? [`They ended around tile ${at.x},${at.y} in ${this.areaName(at.area)}.`] : []),
      ],
      place: this.place(o, at),
    };
  }

  private slow(hits: Hit[], of: number, bot: number): Draft {
    const o = hits[0]!.o;
    const took = median(hits.map((h) => h.o.seconds!));
    return {
      ...this.base("slow", hits, of), problem: `took ${BRIEF.slowRatio} times the bot's time or more for ${this.stageName(o)}`,
      evidence: [`These people needed ${secondsText(took)} (median); the bot needed ${secondsText(bot)}, so ${num(took / bot)} times as long.`, ...this.wordsHeld()],
      place: this.place(o, this.commonPlace(hits)),
    };
  }

  private lost(hits: Hit[], of: number): Draft {
    const o = hits[0]!.o;
    return {
      ...this.base("lost", hits, of), problem: `opened help or the map ${BRIEF.lostOpens} times or more on ${this.stageName(o)}`,
      evidence: [`Per session (median): help opened ${plural(median(hits.map((h) => h.o.help)), "time")}, the map ${plural(median(hits.map((h) => h.o.map)), "time")}.`, ...this.wordsHeld(), this.after(hits)],
      place: this.place(o, this.commonPlace(hits)),
    };
  }

  private firstMinute(): Draft[] {
    const hurt = this.sessions.filter((s) => !s.won && (!s.began || s.played < BRIEF.firstMinute));
    if (!hurt.length) return [];
    const never = hurt.filter((s) => !s.began).length;
    const loads = tally(hurt.map((s) => (s.load ? s.load.replace("_", " ") : "not recorded")));
    const last = tally(hurt.flatMap((s) => (s.last ? [s.last] : [])))[0]?.[0];
    const o = last ? hurt.map((s) => s.objectives.get(last)).find(Boolean) ?? null : null;
    return [{
      kind: "first_minute", id: "first_minute", key: null, sessions: hurt, of: this.sessions.length, problem: "ended in the first minute of play, or never began",
      evidence: [
        `${never} never began play; ${hurt.length - never} left within ${BRIEF.firstMinute} seconds of play.`,
        `Loading: ${tallyText(loads)}. Device: ${tallyText(tally(hurt.map((s) => s.device)))}.`,
        ...(o ? [`The objective on screen for most of those that began: ${this.stageName(o)}.`] : []),
      ],
      place: this.place(o), signals: { neverBegan: never > 0, slowLoad: hurt.filter((s) => s.load === "very_slow").length > hurt.length / 2 },
    }];
  }

  private faults(): Draft[] {
    const group = (w: FaultWord): FaultWord => (w === "webgl_restored" ? "webgl_lost" : w);
    const words = [...new Set(this.sessions.flatMap((s) => s.faults.map((f) => group(f.why))))].sort();
    return words.map((word) => {
      const hurt = this.sessions.filter((s) => s.faults.some((f) => group(f.why) === word));
      const all = hurt.flatMap((s) => s.faults.filter((f) => group(f.why) === word).map((f) => ({ ...f, s })));
      const keys = tally(all.flatMap((f) => (f.at ? [f.at] : [])));
      const o = keys[0] ? hurt.map((s) => s.objectives.get(keys[0]![0])).find(Boolean) ?? null : null;
      const objectives = keys.slice(0, 4).map(([k, n]) => `${this.stageName(hurt.map((s) => s.objectives.get(k)).find(Boolean)!)} ${n}`);
      const area = tally(all.flatMap((f) => (f.area ? [f.area] : [])))[0]?.[0];
      const ended = hurt.filter((s) => !s.won && s.faults.some((f) => group(f.why) === word && s.endTime - f.t <= BRIEF.lastMinute));
      return {
        kind: "fault", id: `fault:${word}`, key: null, sessions: hurt, of: this.sessions.length, problem: `had the fault \`${word}\``,
        evidence: [
          `Fault events: ${tallyText(tally(all.map((f) => f.why)))}.`,
          objectives.length ? `At: ${objectives.join("; ")}.` : "It came before any objective began.",
          `Device: ${tallyText(tally(hurt.map((s) => s.device)))}. Renderer: ${tallyText(tally(hurt.flatMap((s) => s.renderers)))}.`,
          `${ended.length} of ${hurt.length} ended without a win within a minute of it.`,
        ],
        place: this.place(o, area ? { area } : null), endedOne: ended.length > 0,
      } satisfies Draft;
    });
  }

  private performance(): Draft[] {
    const known = this.sessions.filter((s) => s.fps !== null || s.load !== null);
    const hurt = known.filter((s) => s.fps === "choppy" || s.fps === "slideshow" || s.load === "very_slow");
    if (!hurt.length) return [];
    const rows = tally(known.map((s) => `${s.device} in ${s.renderers.join("+") || "an unknown renderer"}: frames ${s.fps ?? "not recorded"}, loading ${(s.load ?? "not recorded").replace("_", " ")}`));
    return [{
      kind: "performance", id: "performance", key: null, sessions: hurt, of: known.length, problem: "ran choppy or loaded very slowly", place: {},
      evidence: rows.slice(0, 8).map(([k, n]) => `${k} (${plural(n, "session")}).`),
    }];
  }

  private unused(): Draft[] {
    const c = this.catalog;
    const n = this.sessions.length;
    if (!c || n < BRIEF.unusedFrom) return [];
    const never = (ids: string[], used: (s: SessionFacts) => Record<string, number>) => ids.filter((id) => !this.sessions.some((s) => (getOwn(used(s), id) ?? 0) > 0));
    const measured = this.sessions.every((s) => s.measured);
    const actions = never(c.actions, (s) => s.acts);
    const vehicles = measured ? never(Object.keys(c.vehicles), (s) => s.vehicles) : [];
    const weapons = measured ? never(Object.keys(c.weapons), (s) => s.weapons) : [];
    const things = (ids: string[], table: BriefCatalog["weapons"]) => ids.map((id) => `${plain(table[id]!.name)} (\`spec.${table[id]!.path}\`)`).join(", ");
    const evidence = [
      ...(actions.length ? [`Buttons nobody pressed: ${actions.join(", ")}.`] : []),
      ...(vehicles.length ? [`Vehicles nobody drove: ${things(vehicles, c.vehicles)}.`] : []),
      ...(weapons.length ? [`Weapons nobody used: ${things(weapons, c.weapons)}.`] : []),
    ];
    if (!evidence.length) return [];
    const parts = [...(actions.length ? [plural(actions.length, "button")] : []), ...(vehicles.length ? [plural(vehicles.length, "vehicle")] : []), ...(weapons.length ? [plural(weapons.length, "weapon")] : [])];
    evidence.push("This is a list to read, not a fault: something may come late in the game.");
    return [{ kind: "unused", id: "unused", key: null, sessions: [], hurt: 0, of: n, problem: "", title: `Nobody in ${n} sessions used ${listed(parts)} the game offers`, evidence, place: {} }];
  }

  private transport(): Draft[] {
    const hurt = this.sessions.filter((s) => s.missing > 0 || s.lost > 0);
    if (!hurt.length) return [];
    const sum = (f: (s: SessionFacts) => number) => hurt.reduce((n, s) => n + f(s), 0);
    return [{
      kind: "transport", id: "transport", key: null, sessions: hurt, of: this.sessions.length, problem: "have gaps in their data", place: {},
      evidence: [`${plural(sum((s) => s.missing), "batch", "batches")} never arrived and the page gave up on ${plural(sum((s) => s.lost), "batch", "batches")}. This is a note about the data, not about the game: these sessions may hold more than is shown.`],
    }];
  }
}
