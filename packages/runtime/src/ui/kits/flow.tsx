import { useEffect, useRef, useState, type ReactElement } from "react";
import { useHud, type HudCtx } from "../context";
import { directorFor } from "../screenText";
import { KIND_LABEL, rewardParts } from "../open/missions";

const CAPTION_MS = 3400;

export function useKitFlow(ctx: Pick<HudCtx, "state" | "spec" | "send" | "sound" | "notices" | "kit" | "director">): { captions: string[]; skipIntro: boolean; skipOffer: boolean } {
  const { state, spec, send, sound, notices, kit } = ctx;
  const director = directorFor(notices, spec, ctx.director);
  const captionsOn = kit?.def.flow.intro === "captions";
  const instant = kit?.def.screens.offer === "stinger" && kit.hud.offers !== "ask";
  const [captions, setCaptions] = useState<string[]>([]);
  const introSent = useRef(false);
  useEffect(() => {
    if (state.mode !== "intro") {
      introSent.current = false;
      return;
    }
    if (!captionsOn || introSent.current) return;
    introSent.current = true;
    setCaptions(director.screen(state).intro);
    send({ type: "start" });
  }, [state.mode, captionsOn, send, director]);
  useEffect(() => {
    if (state.mode === "title") setCaptions([]);
  }, [state.mode]);

  const offer = state.mode === "offer" ? state.open?.offer ?? null : null;
  const taken = useRef("");
  useEffect(() => {
    if (!offer) {
      taken.current = "";
      return;
    }
    if (!instant || taken.current === offer.quest) return;
    taken.current = offer.quest;
    const rewards = rewardParts(spec, offer);
    notices.push("major", {
      key: `mission:start:${offer.quest}`, replace: true, title: offer.title,
      sub: offer.giver ? `${KIND_LABEL[offer.kind]} from ${offer.giver}` : KIND_LABEL[offer.kind],
      body: rewards.length ? `Reward: ${rewards.join(", ")}` : undefined, ms: 3200,
    });
    sound("ui_select");
    send({ type: "accept" });
  }, [offer, instant, notices, send, sound, spec]);

  return { captions, skipIntro: captionsOn, skipOffer: !!instant };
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
