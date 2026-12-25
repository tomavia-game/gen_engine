import type { ReactElement } from "react";
import type { HudGauge, PowerView } from "@gen/spec";
import { useHud } from "../context";
import { Glyph } from "../Glyph";
import { Icon } from "../icons";
import { Gauge } from "./gauge";
import { powerIcon } from "./powerIcon";

const SECOND_NAME: Record<string, string> = {
  gravity_flip: "gravity", time_stop: "time", recall: "going back", world_swap: "the other side", size_shift: "size",
  fire: "fire", water: "water", cold: "cold", charge: "electricity", smoke: "smoke", oil: "oil",
};

const BEAT_NOW = 0.14;

export function PowerIcon({ power }: { power: string }): ReactElement {
  return <Icon name={powerIcon(power)} />;
}

export function powerFill(p: PowerView | undefined): number {
  if (!p) return 1;
  if (p.limit === "free") return 1;
  if (p.limit === "charges" && p.charges) return p.charges.of > 0 ? p.charges.n / p.charges.of : 0;
  return p.fill;
}

export interface BeatPhase {
  through: number;
  now: boolean;
}

export function beatPhase(p: Pick<PowerView, "beatIn" | "beatEvery">): BeatPhase | null {
  if (!p.beatEvery || p.beatIn === undefined) return null;
  const through = Math.max(0, Math.min(1, 1 - p.beatIn / p.beatEvery));
  return { through, now: through >= 1 - BEAT_NOW || through <= BEAT_NOW };
}

export function powerWord(p: PowerView): string {
  if (p.on) return "On";
  if (p.use === "beat") return "Off";
  if (p.ready) return "Ready";
  if (p.limit === "charges") return "Used up";
  if (p.limit === "cooldown") return "Coming back";
  return p.fill <= 0.02 ? "Empty" : "Not enough";
}

export function powerTone(p: PowerView): "on" | "ready" | "out" {
  return p.on ? "on" : p.ready ? "ready" : "out";
}

export function BeatTrack({ p }: { p: PowerView }): ReactElement | null {
  const b = beatPhase(p);
  if (!b) return null;
  return (
    <span className={`gx-pw-beat${b.now ? " is-now" : ""}`} style={{ ["--b" as string]: b.through.toFixed(3) }} role="img" aria-label={b.now ? "Now" : "Wait for the beat"}>
      <i className="gx-pw-lane is-in" /><i className="gx-pw-lane is-out" /><i className="gx-pw-gate" />
    </span>
  );
}

interface Duel { hp: number; maxHp: number; open: boolean }

export function duelOf(p: PowerView): Duel | null {
  const d = (p as PowerView & { duel?: Duel }).duel;
  return d && d.maxHp > 0 && d.hp > 0 ? d : null;
}

function DuelTrack({ d }: { d: Duel }): ReactElement {
  return (
    <span className={`gx-pw-duel${d.open ? " is-open" : ""}`}>
      <span>{d.open ? "Its guard is down" : "Its guard is up"}</span>
      <Gauge form="bar" fill={Math.max(0, Math.min(1, d.hp / d.maxHp))} />
    </span>
  );
}

const SPOKEN = { hold: "Hold", tap: "Press" } as const;

export function PowerMeter({ form, label }: { form: HudGauge; label?: string | undefined }): ReactElement | null {
  const { state, kind } = useHud();
  const p = state.power;
  if (!p) return null;
  const pressed = p.use === "tap" || p.use === "hold";
  const units = p.limit === "charges" && p.charges ? p.charges : undefined;
  const show = p.limit !== "free" && (p.use !== "beat" || p.limit !== "cooldown");
  const word = powerWord(p);
  const second = p.second;
  const duel = duelOf(p);
  const shown: HudGauge = form === "count" && !units ? "bar" : form;
  const own = label && !label.toLowerCase().startsWith(p.name.toLowerCase()) ? label : "";
  return (
    <div className={`gx-pw is-${powerTone(p)}`} data-power={p.power} data-limit={p.limit} role="group"
      aria-label={`${p.name}. ${word}.${units ? ` ${units.n} of ${units.of} left.` : show ? ` ${Math.round(powerFill(p) * 100)} percent.` : ""}`}>
      <span className="gx-pw-mark"><PowerIcon power={p.power} /></span>
      <span className="gx-pw-body">
        <span className="gx-pw-head">
          {own ? <span className="gk-k gx-pw-k">{own}</span> : null}
          <b className="gx-pw-name">{p.name}</b>
          <span className="gx-pw-word">{word}</span>
        </span>
        {show ? <Gauge form={shown} fill={powerFill(p)} {...(units ? { units } : {})} /> : null}
        <BeatTrack p={p} />
        {duel ? <DuelTrack d={duel} /> : null}
        {second ? <span className="gx-pw-second"><PowerIcon power={second.power} /><span>Also {SECOND_NAME[second.substance ?? second.power] ?? "a second power"}</span></span> : null}
      </span>
      {pressed && kind !== "touch" ? <span className="gx-pw-key" aria-label={SPOKEN[p.use as "hold" | "tap"]}>{p.use === "hold" ? <small>Hold</small> : null}<Glyph action="power" /></span> : null}
    </div>
  );
}
