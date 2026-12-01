/** Quest tracker, boss bar, wave and timer, interact prompt and ability slots. */
import { Button, type QuestView } from "@gen/spec";
import type { ReactElement } from "react";
import { useHud } from "../context";
import { Glyph, type GlyphAction } from "../Glyph";
import { Icon, weaponKindIcon, type IconName } from "../icons";
import { formatTime, interactTarget } from "../labels";
import { activeQuests, nextStep, questLine } from "../objectives";
import { resolveSlot } from "../assets";
import { SpriteImg } from "../SlotImage";
import { ItemIcon } from "./Status";

/* ------------------------------------------------------------------ quests */

/** Main quest first, then the side quests that changed most recently. */
export function pickQuests(quests: readonly QuestView[], flash: Record<string, number>, sides = 2): QuestView[] {
  const all = activeQuests(quests, flash);
  const main = all.filter((q) => q.main).slice(0, 1);
  return [...main, ...all.filter((q) => !q.main).slice(0, sides)];
}

function Progress({ q }: { q: QuestView }): ReactElement | null {
  if (q.goal <= 1) return null;
  const n = Math.min(q.progress, q.goal);
  return (
    <div className="gx-quest-prog" aria-label={`${n} of ${q.goal}`}>
      <div className="gx-bar"><div className="gx-bar-fill" style={{ width: `${Math.min(100, (n / q.goal) * 100)}%` }} /></div>
      <span>{n}/{q.goal}</span>
    </div>
  );
}

/** The highlighted "Next" step when something stands between the player and the quest stage. */
function NextLine({ instruction, reason }: { instruction: string; reason: string }): ReactElement {
  return (
    <div className="gx-next">
      <span className="gx-next-k"><Icon name="crit" />Next</span>
      <span className="gx-next-text">{instruction}</span>
      {reason ? <span className="gx-next-why">{reason}</span> : null}
    </div>
  );
}

export function QuestTracker(): ReactElement | null {
  const { state, notices } = useHud();
  const shown = pickQuests(state.quests, notices.questFlash);
  const step = nextStep(state);
  if (!shown.length && !step) return null;
  const now = performance.now();
  const hasMain = shown.some((q) => q.main);
  return (
    <div className="gx-quests" aria-label="Objectives" role="region">
      {!hasMain && step ? (
        <div className="gx-chip gx-quest is-main">
          <div className="gx-quest-title"><Icon name="flag" />Next</div>
          <div className="gx-quest-text">{step.instruction}</div>
          {step.reason ? <div className="gx-next-why">{step.reason}</div> : null}
        </div>
      ) : null}
      {shown.map((q) => {
        const at = notices.questFlash[q.id] ?? 0;
        const flash = at > 0 && now - at < 2000;
        const detour = q.main && step?.detour;
        return (
          <div
            key={`${q.id}:${flash ? at : 0}`}
            className={`gx-chip gx-quest${q.main ? " is-main" : " is-side"}${flash ? " is-flash" : ""}${detour ? " is-blocked" : ""}`}
          >
            <div className="gx-quest-title"><Icon name={q.main ? "flag" : "scroll"} /><span>{q.title}</span></div>
            <div className="gx-quest-text">{questLine(q)}</div>
            <Progress q={q} />
            {detour && step ? <NextLine instruction={step.instruction} reason={step.reason} /> : null}
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------- boss */

export function BossBar(): ReactElement | null {
  const { state } = useHud();
  const b = state.boss;
  if (!b) return null;
  const pct = b.maxHp > 0 ? Math.max(0, Math.min(100, (b.hp / b.maxHp) * 100)) : 0;
  const remaining = Math.max(1, b.phases - b.phase);
  return (
    <div className="gx-boss" role="img" aria-label={`${b.name}, ${Math.round(pct)} percent health, phase ${b.phase + 1} of ${b.phases}`}>
      <div className="gx-boss-head">
        <span style={{ minWidth: 0, display: "flex", alignItems: "baseline", gap: ".6em" }}>
          <span className="gx-boss-name gx-display">{b.name}</span>
          {b.title ? <span className="gx-boss-title">{b.title}</span> : null}
        </span>
        {b.phases > 1 ? (
          <span className="gx-boss-pips">
            {Array.from({ length: b.phases }, (_, i) => <i key={i} className={`gx-pip${i < remaining ? " is-on" : ""}`} />)}
          </span>
        ) : null}
      </div>
      <div className="gx-bar">
        <div className="gx-bar-trail" style={{ width: `${pct}%` }} />
        <div className="gx-bar-fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ wave & timer */

export function WaveAndTimer(): ReactElement | null {
  const { state } = useHud();
  const w = state.wave;
  const t = state.timeLeft;
  if (!w && !(t >= 0)) return null;
  return (
    <div style={{ display: "flex", gap: ".5em", alignItems: "center" }}>
      {w ? (
        <div className="gx-chip gx-wave">
          <Icon name="waves" />
          <span className="gx-display">Wave {w.n}<small> / {w.of}</small></span>
          {w.remaining > 0 ? <small>{w.remaining} left</small> : w.nextIn > 0 ? <small>next in {Math.ceil(w.nextIn)}s</small> : null}
        </div>
      ) : null}
      {t >= 0 ? (
        <div className={`gx-chip gx-timer${t < 30 ? " is-low" : ""}`} role="timer" aria-label={`${formatTime(t)} left`}>
          <Icon name="hourglass" />{formatTime(t)}
        </div>
      ) : null}
    </div>
  );
}

/* ----------------------------------------------------------------- interact */

export function InteractPrompt(): ReactElement | null {
  const { state, spec } = useHud();
  const target = interactTarget(state, spec);
  if (!target) return null;
  return (
    <div className="gx-chip gx-interact" key={target.phrase} role="status">
      <Glyph action="interact" />
      <span>{target.phrase}</span>
    </div>
  );
}

/* -------------------------------------------------------------- ability slots */

interface SlotDef {
  action: GlyphAction;
  fill: number;
  icon: ReactElement;
  label: string;
  count?: number;
}

export function useSlotDefs(): SlotDef[] {
  const { state, spec, relevant, assets } = useHud();
  const p = state.player;
  const weaponIcon = (id: string, fallback: IconName): ReactElement => {
    const img = resolveSlot(assets, `weapon:${id}`);
    if (img) return <SpriteImg img={img} />;
    const kind = spec.weapons.find((w) => w.id === id)?.kind;
    return <Icon name={kind ? weaponKindIcon(kind) : fallback} />;
  };
  const name = (id: string, fallback: string) => spec.weapons.find((w) => w.id === id)?.name ?? fallback;
  const out: SlotDef[] = [];
  if (relevant & Button.Dash) out.push({ action: "dash", fill: p.cooldowns.dash, icon: <Icon name="dash" />, label: "Dash" });
  if (relevant & Button.Secondary) out.push({ action: "secondary", fill: p.cooldowns.secondary, icon: weaponIcon(p.weapons.secondary, "shot"), label: name(p.weapons.secondary, "Secondary") });
  if (relevant & Button.Special) out.push({ action: "special", fill: p.cooldowns.special, icon: p.weapons.special ? weaponIcon(p.weapons.special, "star") : <Icon name="shield" />, label: name(p.weapons.special, "Special") });
  if (p.quickItem) {
    const it = spec.items.find((i) => i.id === p.quickItem);
    out.push({ action: "item", fill: 1, icon: <ItemIcon item={p.quickItem} />, label: it?.name ?? "Item", count: p.inventory[p.quickItem] ?? 0 });
  }
  return out;
}

export function AbilitySlots(): ReactElement | null {
  const defs = useSlotDefs();
  if (!defs.length) return null;
  return (
    <div className="gx-row" style={{ gap: ".7em", alignItems: "flex-end" }}>
      {defs.map((d) => {
        const ready = d.fill >= 0.999;
        return (
          <div key={d.action} className={`gx-slot${ready ? " is-ready" : ""}`} aria-label={`${d.label}${ready ? " ready" : " cooling down"}`}>
            <div className="gx-slot-ring" style={{ ["--p" as string]: String(Math.max(0, Math.min(1, d.fill))) }}>
              {d.icon}
              {d.count !== undefined && d.count > 1 ? <span className="gx-slot-count">{d.count}</span> : null}
            </div>
            <Glyph action={d.action} />
          </div>
        );
      })}
    </div>
  );
}
