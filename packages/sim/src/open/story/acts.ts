/**
 * Acts (spec.open.story.acts, Mission.act). The current act is the lowest act that still
 * has an unfinished story mission (or finale); when every act is done it is the last.
 * When it rises the act begins: the `act` event carries the title and the intro, the
 * `act_began` trigger fires with its number, and the act banner shows for
 * STORY.actBanner seconds of play.
 *
 * Missions of a later act are not offered before the earlier acts' story missions are
 * done, whatever their requirements say. The compiler orders requirements the same way;
 * the sim holds the order too, so a hand-written spec cannot break it. The offer flow is
 * the mission system's (offers.ts): this file only takes back an offer card for a
 * mission the act does not allow yet (offering the giver's next allowed mission
 * instead) and the map markers of such missions, in the story system's sync.
 *
 * A game without acts has act 0: nothing shows, nothing is held back.
 */
import { STORY, type MapMarker, type Quest } from "@gen/spec";
import type { Game } from "../../game";
import { knowledge } from "../../guide";
import { landmarkName, npcName } from "../../guide/names";
import { missions, questDef } from "../missions/data";
import { offersAt, offerView, openOffer } from "../missions/offers";
import { story } from "./data";

export const actsOf = (g: Game) => g.spec.open?.story?.acts ?? [];

const storyKind = (q: Quest) => q.mission?.kind === "story" || q.mission?.kind === "finale";

/** The act the quest states say the story is in (0 without acts). */
export function questAct(g: Game): number {
  const acts = actsOf(g);
  if (!acts.length) return 0;
  for (let n = 1; n <= acts.length; n++) {
    for (const qd of g.spec.quests) {
      if (!qd.mission || qd.mission.act !== n || !storyKind(qd)) continue;
      if (g.d.quests.find((x) => x.id === qd.id)?.state !== "done") return n;
    }
  }
  return acts.length;
}

/** The current act: from the quests, never below what an injection set. */
export function currentAct(g: Game): number {
  const acts = actsOf(g);
  if (!acts.length) return 0;
  return Math.min(acts.length, Math.max(questAct(g), story(g).actFloor));
}

/** May this mission be offered in the current act? Missions without an act always may. */
export function actAllows(g: Game, qd: Quest | undefined): boolean {
  const a = qd?.mission?.act;
  if (!a || !actsOf(g).length) return true;
  return a <= currentAct(g);
}

/** Per playing tick: announce every act the story has risen into; count the banner down. */
export function tickActs(g: Game): void {
  const d = story(g);
  if (d.banner > 0) d.banner = Math.max(0, d.banner - g.dt);
  const acts = actsOf(g);
  if (!acts.length) return;
  const cur = currentAct(g);
  while (d.act < cur) {
    d.act++;
    const act = acts[d.act - 1]!;
    d.banner = STORY.actBanner;
    g.emit({ t: "act", n: d.act, title: act.title, text: act.intro });
    g.signal("act_began", "", d.act);
  }
}

/** Injection.act: put the story in act n quietly (a test or a bot's mission start). */
export function injectAct(g: Game, n: number): void {
  const acts = actsOf(g);
  if (!acts.length) return;
  const d = story(g);
  d.actFloor = Math.max(0, Math.min(acts.length, Math.round(n)));
  d.act = Math.max(d.act, currentAct(g));
  d.banner = 0;
}

export function actView(g: Game): { n: number; of: number; title: string; intro: string; banner: number } | null {
  const acts = actsOf(g);
  const d = story(g);
  if (!acts.length || d.act < 1) return null;
  const act = acts[d.act - 1]!;
  return { n: d.act, of: acts.length, title: act.title, intro: act.intro, banner: Math.round(d.banner * 10) / 10 };
}

/**
 * After the mission system's sync: an offer card for a mission the act holds back is
 * swapped for the same giver's next allowed one, or closed. Runs in the same step the
 * card opened, so the `mission` "offered" event of the held-back mission is taken out of
 * this step's events before anyone sees it.
 */
export function holdOffers(g: Game): void {
  if (!actsOf(g).length || g.d.state.mode !== "offer") return;
  const m = missions(g);
  const qd = questDef(g, m.offer);
  if (!qd || actAllows(g, qd)) return;
  const ev = g.events.findIndex((e) => e.t === "mission" && e.state === "offered" && e.quest === qd.id);
  if (ev >= 0) g.events.splice(ev, 1);
  const who = qd.mission?.giver || qd.mission?.at || "";
  const alt = who ? offersAt(g, who).find((x) => actAllows(g, x)) : undefined;
  m.offer = "";
  g.d.state.mode = "playing";
  if (alt) openOffer(g, alt.id);
  const v = g.d.state.open;
  if (v) v.offer = offerView(g);
}

/** Map markers: none for missions the act holds back; a giver who also has an allowed one shows that one. */
export function holdMarkers(g: Game, markers: MapMarker[]): void {
  if (!actsOf(g).length) return;
  const k = knowledge(g);
  for (let i = markers.length - 1; i >= 0; i--) {
    const mk = markers[i]!;
    if (!mk.id.startsWith("mission:")) continue;
    const qd = questDef(g, mk.id.slice(8));
    if (!qd || actAllows(g, qd)) continue;
    const who = qd.mission?.giver || qd.mission?.at || "";
    const alt = who ? offersAt(g, who).find((x) => actAllows(g, x)) : undefined;
    if (!alt?.mission) {
      markers.splice(i, 1);
      continue;
    }
    mk.id = `mission:${alt.id}`;
    mk.icon = alt.mission.kind;
    mk.label = alt.mission.giver ? `${npcName(k, alt.mission.giver)}: ${alt.title}` : `${alt.title} at ${landmarkName(k, alt.mission.at)}`;
  }
}

