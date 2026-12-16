/** Top-left status: health, XP, currency and collectibles. */
import { useId, type ReactElement } from "react";
import { useHud } from "../context";
import { Icon, itemKindIcon } from "../icons";
import { resolveSlot, type SlotImg } from "../assets";
import { SpriteImg } from "../SlotImage";
import { collectibleGoal } from "../labels";
import { itemIconRef } from "../../assets/stateLook";

/** Health per heart. Tier 3 (100 hp) shows five hearts; tanky heroes get more, never past HEART_LIMIT. */
export const HP_PER_HEART = 20;
const HEART_LIMIT = 12;

const HEART = "M12 21s-1.2-.8-2.9-2.1C5.6 16.1 2 12.8 2 8.6 2 5.5 4.4 3 7.4 3c1.9 0 3.6 1 4.6 2.5C13 4 14.7 3 16.6 3 19.6 3 22 5.5 22 8.6c0 4.2-3.6 7.5-7.1 10.3C13.2 20.2 12 21 12 21z";

function Heart({ fill }: { fill: number }): ReactElement {
  const id = useId();
  return (
    <svg className="gx-heart" viewBox="0 0 24 22" aria-hidden>
      <defs>
        <clipPath id={id}><rect x="0" y="0" width={24 * fill} height="22" /></clipPath>
      </defs>
      <path d={HEART} className="gx-heart-empty" />
      {fill > 0 ? <path d={HEART} className="gx-heart-fill" clipPath={`url(#${id})`} /> : null}
      {fill > 0 ? <ellipse cx="7.6" cy="7.6" rx="2.2" ry="1.5" className="gx-heart-hi" clipPath={`url(#${id})`} /> : null}
      <path d={HEART} className="gx-heart-line" />
    </svg>
  );
}

export function heartFills(hp: number, maxHp: number): number[] {
  // The row is sized to the maximum, so full health is a full row (round C, #232: a tough game gives 0.9 of the
  // standard health, 90, which hearts worth 20 each drew as four and a half before any hit). The number of
  // hearts is the nearest whole count of 20s and each heart is worth an equal share of the maximum.
  const n = Math.max(1, Math.round(maxHp / HP_PER_HEART));
  const per = maxHp > 0 ? maxHp / n : HP_PER_HEART;
  return Array.from({ length: n }, (_, i) => {
    const f = Math.max(0, Math.min(1, (hp - i * per) / per));
    // Quarter hearts: finer steps are unreadable at HUD size.
    return Math.ceil(f * 4 - 1e-6) / 4 + 0;
  });
}

export function Health(): ReactElement {
  const { state, spec, notices } = useHud();
  const { hp, maxHp } = state.player;
  const low = maxHp > 0 && hp / maxHp <= 0.25 && hp > 0;
  const hurt = notices.hurtAt > 0 && performance.now() - notices.hurtAt < 500;
  const useHearts = spec.look.health === "hearts" && Math.round(maxHp / HP_PER_HEART) <= HEART_LIMIT;
  const label = `Health ${Math.ceil(hp)} of ${Math.round(maxHp)}`;
  if (useHearts) {
    return (
      <div key={hurt ? notices.hurtAt : "calm"} className={`gx-hearts${low ? " gx-low" : ""}${hurt ? " gx-hurt" : ""}`} role="img" aria-label={label}>
        {heartFills(hp, maxHp).map((f, i) => <Heart key={i} fill={f} />)}
      </div>
    );
  }
  const pct = maxHp > 0 ? Math.max(0, Math.min(100, (hp / maxHp) * 100)) : 0;
  return (
    <div key={hurt ? notices.hurtAt : "calm"} className={`gx-hp${low ? " gx-low" : ""}${hurt ? " gx-hurt" : ""}`} role="img" aria-label={label}>
      <div className="gx-bar">
        <div className="gx-bar-trail" style={{ width: `${pct}%` }} />
        <div className="gx-bar-fill" style={{ width: `${pct}%` }} />
      </div>
      <span className="gx-hp-num">{Math.ceil(hp)}<span style={{ opacity: 0.6 }}>/{Math.round(maxHp)}</span></span>
    </div>
  );
}

export function XpBar(): ReactElement | null {
  const { state, spec } = useHud();
  if (!spec.progression.xp) return null;
  const { level, xp, xpNext } = state.player;
  const pct = xpNext > 0 ? Math.max(0, Math.min(100, (xp / xpNext) * 100)) : 0;
  return (
    <div className="gx-xp" role="img" aria-label={`Level ${level}, ${Math.round(pct)} percent to next`}>
      <span className="gx-xp-lv gx-display">Lv {level}</span>
      <div className="gx-bar"><div className="gx-bar-fill" style={{ width: `${pct}%` }} /></div>
    </div>
  );
}

/** An item's picture: a block item its block's art and a gun its weapon (as the bag does, assets/stateLook.ts), else its own slot, else an icon by kind. */
export function ItemIcon({ item }: { item: string }): ReactElement {
  const { assets, spec } = useHud();
  let img: SlotImg | null = null;
  for (const slot of itemIconRef(spec, item).slots) if ((img = resolveSlot(assets, slot))) break;
  if (img) return <SpriteImg img={img} />;
  const kind = spec.items.find((i) => i.id === item)?.kind;
  return <Icon name={itemKindIcon(kind)} />;
}

function Counter({ item, n, goal }: { item: string; n: number; goal?: number }): ReactElement {
  const { notices, spec } = useHud();
  const at = notices.bump[item] ?? 0;
  const bumping = at > 0 && performance.now() - at < 600;
  const name = spec.items.find((i) => i.id === item)?.name ?? item;
  return (
    <span key={bumping ? at : "still"} className={`gx-chip gx-counter${bumping ? " is-bump" : ""}`} aria-label={`${name}: ${n}${goal ? ` of ${goal}` : ""}`}>
      <ItemIcon item={item} />
      <span>{n}{goal ? <small>/{goal}</small> : null}</span>
    </span>
  );
}

export function Counters(): ReactElement | null {
  const { state, spec } = useHud();
  const inv = state.player.inventory;
  const list: { item: string; n: number; goal?: number }[] = [];
  const cur = spec.progression.currency;
  // Open worlds show money in their own counter, beside the minimap.
  if (cur && !state.open) list.push({ item: cur, n: inv[cur] ?? 0 });
  for (const it of spec.items) {
    if (it.kind !== "collectible" || it.id === cur) continue;
    const n = inv[it.id] ?? 0;
    const goal = collectibleGoal(spec, it.id);
    // Show a collectible once found, or from the start when a quest asks for it.
    if (n > 0 || goal > 0) list.push({ item: it.id, n, goal: goal || undefined });
  }
  if (!list.length) return null;
  return <div className="gx-counters">{list.map((c) => <Counter key={c.item} {...c} />)}</div>;
}
