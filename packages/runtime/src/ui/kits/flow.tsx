import { useEffect, useRef, useState, type ReactElement } from "react";
import type { GameSpec, MissionOfferView, SimState } from "@gen/spec";
import { useHud, type HudCtx } from "../context";
import { directorFor } from "../screenText";
import { KIND_LABEL, rewardParts } from "../open/missions";
import type { KitRuntime } from "./runtime";

export const CAPTION_MS = 3400;
export const OFFER_BANNER_MS = 3200;

export interface FlowPlan {
  captions: boolean;
  instant: boolean;
  deadGuardMs: number;
}

export const CLASSIC_DEAD_GUARD_MS = 600;

export function flowPlan(kit: KitRuntime | null | undefined): FlowPlan {
  return {
    captions: kit?.def.flow.intro === "captions",
    instant: !!kit && kit.def.screens.offer === "stinger" && kit.hud.offers !== "ask",
    deadGuardMs: kit?.def.flow.deadGuardMs ?? CLASSIC_DEAD_GUARD_MS,
  };
}

export function introStep(mode: SimState["mode"], captions: boolean, sent: boolean): { sent: boolean; start: boolean } {
  if (mode !== "intro") return { sent: false, start: false };
  if (!captions || sent) return { sent, start: false };
  return { sent: true, start: true };
}

export function offerStep(offer: Pick<MissionOfferView, "quest"> | null, instant: boolean, taken: string): { taken: string; accept: boolean } {
  if (!offer) return { taken: "", accept: false };
  if (!instant || taken === offer.quest) return { taken, accept: false };
  return { taken: offer.quest, accept: true };
}

export function offerBanner(spec: GameSpec, offer: MissionOfferView): { key: string; replace: true; title: string; sub: string; body: string | undefined; ms: number } {
  const rewards = rewardParts(spec, offer).map((r, i) => (i ? r.replace(/^(?:An?|The|Your)\b/, (w) => w.toLowerCase()) : r));
  return {
    key: `mission:start:${offer.quest}`, replace: true, title: offer.title,
    sub: offer.giver ? `${KIND_LABEL[offer.kind]} from ${offer.giver}` : KIND_LABEL[offer.kind],
    body: rewards.length ? `Reward: ${rewards.join(", ")}` : undefined, ms: OFFER_BANNER_MS,
  };
}

export function useKitFlow(ctx: Pick<HudCtx, "state" | "spec" | "send" | "sound" | "notices" | "kit" | "director">): { captions: string[]; skipIntro: boolean; skipOffer: boolean } {
  const { state, spec, send, sound, notices, kit } = ctx;
  const director = directorFor(notices, spec, ctx.director);
  const plan = flowPlan(kit);
  const [captions, setCaptions] = useState<string[]>([]);
  const introSent = useRef(false);
  useEffect(() => {
    const step = introStep(state.mode, plan.captions, introSent.current);
    introSent.current = step.sent;
    if (!step.start) return;
    setCaptions(director.screen(state).intro);
    send({ type: "start" });
  }, [state.mode, plan.captions, send, director]);
  useEffect(() => {
    if (state.mode === "title") setCaptions([]);
  }, [state.mode]);

  const offer = state.mode === "offer" ? state.open?.offer ?? null : null;
  const taken = useRef("");
  useEffect(() => {
    const step = offerStep(offer, plan.instant, taken.current);
    taken.current = step.taken;
    if (!step.accept || !offer) return;
    notices.push("major", offerBanner(spec, offer));
    sound("ui_select");
    send({ type: "accept" });
  }, [offer, plan.instant, notices, send, sound, spec]);

  return { captions, skipIntro: plan.captions, skipOffer: plan.instant };
}

export function Captions({ lines }: { lines: string[] }): ReactElement | null {
  const { state, paused } = useHud();
  const [i, setI] = useState(0);
  const playing = state.mode === "playing" && !paused;
  useEffect(() => setI(0), [lines]);
  useEffect(() => {
    if (!playing || i >= lines.length) return;
    const t = setTimeout(() => setI((n) => n + 1), CAPTION_MS);
    return () => clearTimeout(t);
  }, [playing, i, lines]);
  if (!lines.length || i >= lines.length || state.mode !== "playing") return null;
  return (
    <div className="gk-captions" role="status" aria-live="polite">
      <p key={i} className="gk-caption">{lines[i]}</p>
    </div>
  );
}
