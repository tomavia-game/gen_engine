import { useEffect, useRef, useState, type ReactElement } from "react";
import type { DialogueView } from "@gen/spec";
import { useHud } from "../context";
import { resolveSlot } from "../assets";
import { SpriteImg } from "../SlotImage";
import { useMenu, useNavHandler, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { Icon } from "../icons";
import { UI_ATTR } from "../../input/dom";
import { Dress } from "../kits/made/Dress";

const CPS = 52;
const PAUSES: Record<string, number> = { ",": 0.07, ";": 0.1, ":": 0.1, ".": 0.2, "!": 0.2, "?": 0.2, "…": 0.25 };

function prefersReducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function revealSchedule(text: string, cps = CPS): number[] {
  const out: number[] = [];
  let t = 0;
  for (let i = 0; i < text.length; i++) {
    out.push(t);
    t += 1 / cps + (PAUSES[text[i]!] && text[i + 1] === " " ? PAUSES[text[i]!]! : 0);
  }
  return out;
}

export function useTypewriter(text: string, key: string, onTick?: () => void): { shown: number; done: boolean; complete(): void } {
  const tickRef = useRef(onTick);
  tickRef.current = onTick;
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? text.length : 0));
  const raf = useRef(0);
  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(text.length);
      return;
    }
    setShown(0);
    const sched = revealSchedule(text);
    const t0 = performance.now();
    let ticked = 0;
    const step = () => {
      const el = (performance.now() - t0) / 1000;
      let n = 0;
      while (n < sched.length && sched[n]! <= el) n++;
      if (n >= ticked + 3) {
        ticked = n;
        tickRef.current?.();
      }
      setShown(n);
      if (n < text.length) raf.current = requestAnimationFrame(step);
    };
    raf.current = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf.current);
  }, [key]);
  return {
    shown,
    done: shown >= text.length,
    complete() {
      cancelAnimationFrame(raf.current);
      setShown(text.length);
    },
  };
}

const EMOTE_MARK: Record<string, string> = {
  happy: "♪", sad: "…", angry: "!", surprised: "!?", worried: "?", smug: "~", thinking: "…?",
};

export function initial(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const word = words.length > 1 && /^(the|a|an|old|young|sir|lady|lord)$/i.test(words[0]!) ? words[1]! : words[0] ?? "?";
  return (word[0] ?? "?").toUpperCase();
}

export function Portrait({ who, name }: { who: string; name: string }): ReactElement {
  const { assets } = useHud();
  const painted = resolveSlot(assets, `portrait:${who}`);
  if (painted) return <div className="gx-portrait"><SpriteImg img={painted} /></div>;
  const sprite = resolveSlot(assets, who === "player" ? "player" : `npc:${who}`);
  if (sprite) return <div className="gx-portrait"><SpriteImg img={sprite} crop="portrait" /></div>;
  return <div className="gx-portrait is-initial gx-display" aria-hidden>{initial(name)}</div>;
}

export function answerIndex(e: Pick<KeyboardEvent, "code" | "repeat" | "ctrlKey" | "metaKey" | "altKey">): number {
  const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
  return n && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey ? Number(n[1]) - 1 : -1;
}

function DialoguePanel({ d, active, onPause }: { d: DialogueView; active: boolean; onPause(): void }): ReactElement {
  const { send, sound, spec } = useHud();
  const nodeKey = `${d.id}|${d.who}|${d.text}`;
  const tw = useTypewriter(d.text, nodeKey, () => sound("blip"));
  const [sentFor, setSentFor] = useState<string | null>(null);
  const choicesRef = useRef<HTMLDivElement>(null);
  const hasChoices = d.choices.length > 0;
  const choosing = tw.done && hasChoices;
  const narrator = d.who === "narrator";
  const thing = d.who === "sign" && d.id !== "sign";
  const name = d.name || (d.who === "player" ? spec.player.name : "");

  useEffect(() => {
    if (!sentFor) return;
    const t = setTimeout(() => setSentFor(null), 1200);
    return () => clearTimeout(t);
  }, [sentFor]);

  const confirm = () => {
    if (!tw.done) {
      tw.complete();
      return;
    }
    if (hasChoices || sentFor === nodeKey) return;
    setSentFor(nodeKey);
    sound("ui_select");
    send({ type: "dialogue_advance" });
  };
  const choose = (index: number) => {
    const c = d.choices[index];
    if (!c?.enabled || sentFor === nodeKey) return;
    setSentFor(nodeKey);
    sound("ui_select");
    send({ type: "dialogue_choice", index });
  };

  const chooseRef = useRef(choose);
  chooseRef.current = choose;
  const picking = active && choosing;
  useEffect(() => {
    if (!picking) return;
    const onKey = (e: KeyboardEvent) => {
      const index = answerIndex(e);
      if (index < 0) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      chooseRef.current(index);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [picking]);

  useNavHandler((n) => {
    if (n === "confirm") confirm();
    else if (n === "back" || n === "pause") onPause();
    return true;
  }, active && !choosing);
  useMenu(choicesRef, { active: picking, onBack: onPause, onMove: () => sound("ui_move") });

  return (
    <div className="gx-screen gx-dlgwrap" {...{ [UI_ATTR]: "" }} onClick={choosing ? undefined : confirm}>
      <div className={`gx-dlg${narrator ? " is-narrator" : ""}${thing ? " is-thing" : ""}`} role="dialog" aria-label={thing ? name : name ? `${name} says` : "Narration"}>
        {!narrator && !thing ? (
          <div className="gx-dlg-portrait" data-emote={d.emote}>
            <Portrait key={d.who} who={d.who} name={name} />
            {d.emote && d.emote !== "neutral" && EMOTE_MARK[d.emote] ? (
              <span key={nodeKey} className="gx-emote" title={d.emote} aria-label={d.emote}>{EMOTE_MARK[d.emote]}</span>
            ) : null}
          </div>
        ) : null}
        <div className="gx-panel gx-dlg-box">
          <Dress at="talk" />
          {name && !narrator ? <div className="gx-dlg-name gx-display">{name}</div> : null}
          <p className="gx-dlg-text">
            <span className="gx-sr">{d.text}</span>
            <span aria-hidden>
              {d.text.slice(0, tw.shown)}
              <span className="gx-ghost">{d.text.slice(tw.shown)}</span>
            </span>
          </p>
          {choosing ? (
            <div className="gx-dlg-choices" ref={choicesRef} role="menu">
              {d.choices.map((c, i) => (
                <button
                  key={`${nodeKey}:${i}`}
                  type="button"
                  role="menuitem"
                  className={`gx-btn gx-choice${c.enabled ? "" : " is-off"}`}
                  style={{ animationDelay: `${i * 0.05}s` }}
                  {...{ [NAV_ATTR]: "" }}
                  aria-disabled={!c.enabled}
                  onClick={(e) => { e.stopPropagation(); choose(i); }}
                >
                  <span className="gx-choice-n">{c.enabled ? i + 1 : <Icon name="lock" />}</span>
                  <span className="gx-choice-t">{c.text}</span>
                </button>
              ))}
            </div>
          ) : null}
          {tw.done && !hasChoices ? (
            <div className="gx-dlg-next" aria-hidden><Glyph action="confirm" /><Icon name="chevron" /></div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function DialogueScreen({ active, onPause }: { active: boolean; onPause(): void }): ReactElement | null {
  const { state } = useHud();
  if (!state.dialogue) return null;
  return <DialoguePanel d={state.dialogue} active={active} onPause={onPause} />;
}
