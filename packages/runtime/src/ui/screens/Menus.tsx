/** Shop, level-up draft, death, results. */
import { useEffect, useRef, useState, type ReactElement } from "react";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { ConfirmPrompt, Glyph } from "../Glyph";
import { Icon, statIcon } from "../icons";
import { ItemIcon } from "../play/Status";
import { humanize } from "../notices";
import { TitleBackdrop } from "./TitleIntro";
import { SellList, ShopTabs, type ShopTab } from "../open/flesh/CitySell";
import { deathScreenText, deathScreenTitle, timesDownText } from "../deathText";
import { endStats } from "./endStats";
import { EndGate, type ConfirmKey } from "./endGate";

const navAttr = { [NAV_ATTR]: "" };

/* -------------------------------------------------------------------- shop */

export function ShopScreen({ active }: { active: boolean }): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const shop = state.shop;
  // C1: open worlds add a Sell tab (ui/open/flesh/CitySell.tsx).
  const [tab, setTab] = useState<ShopTab>("buy");
  const close = () => {
    sound("ui_back");
    send({ type: "close" });
  };
  useMenu(ref, { active: active && !!shop, onBack: close, onMove: () => sound("ui_move") });
  if (!shop) return null;
  const npc = spec.npcs.find((n) => n.id === shop.npc);
  const cur = spec.progression.currency;
  const wallet = cur ? state.player.inventory[cur] ?? 0 : 0;
  return (
    <div className="gx-screen gx-scrim">
      <div className="gx-panel gx-modal gx-shop" ref={ref} role="dialog" aria-label={`${npc?.name ?? "Shop"}`}>
        <div className="gx-modal-head">
          <div>
            <h2 className="gx-modal-title gx-display">{npc?.name ?? "Shop"}</h2>
            {npc?.role ? <div className="gx-modal-sub">{npc.role}</div> : null}
          </div>
          {cur ? (
            <span className="gx-wallet" aria-label={`You have ${wallet}`}><ItemIcon item={cur} />{wallet}</span>
          ) : null}
        </div>
        {spec.open ? <ShopTabs tab={tab} onTab={setTab} /> : null}
        {spec.open && tab === "sell" ? <SellList /> : <div className="gx-shop-list" data-gx-scroll="">
          {shop.items.map((s) => {
            const item = spec.items.find((i) => i.id === s.item);
            const owned = state.player.inventory[s.item] ?? 0;
            return (
              <button
                key={s.item}
                type="button"
                className="gx-btn gx-shop-row"
                {...navAttr}
                aria-disabled={!s.affordable}
                aria-label={`${item?.name ?? s.item}, ${s.price}${s.affordable ? "" : ", not enough"}`}
                onClick={() => {
                  if (!s.affordable) return;
                  sound("ui_select");
                  send({ type: "shop_buy", item: s.item });
                }}
              >
                <span className="gx-shop-icon"><ItemIcon item={s.item} /></span>
                <span style={{ minWidth: 0 }}>
                  <span className="gx-shop-name">{item?.name ?? humanize(s.item)}{owned ? <span className="gx-owned">owned {owned}</span> : null}</span>
                  {item?.desc ? <span className="gx-shop-desc">{item.desc}</span> : null}
                </span>
                <span className={`gx-price${s.affordable ? "" : " is-short"}`}>
                  {cur ? <ItemIcon item={cur} /> : null}{s.price}
                </span>
              </button>
            );
          })}
        </div>}
        <button type="button" className="gx-btn" {...navAttr} onClick={close}>
          Leave <Glyph action="back" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ level up */

export function LevelUpScreen({ active, onPause }: { active: boolean; onPause(): void }): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const key = state.draft.join(",");
  // Guard against a mashed attack button picking a card before the player has read them.
  useMenu(ref, { active: active && state.draft.length > 0, horizontal: true, guardMs: 450, onBack: onPause, onMove: () => sound("ui_move") });
  if (!state.draft.length) return null;
  return (
    <div className="gx-screen gx-scrim">
      <div className="gx-panel gx-modal gx-levelup" role="dialog" aria-label="Level up">
        <div className="gx-modal-head">
          <div>
            {/* A game without experience offers the choice as a reward (a boss rush after each boss): no level to name. */}
            <h2 className="gx-modal-title gx-display">{spec.progression.xp ? `Level ${state.player.level}` : "Your reward"}</h2>
            {/* Which input takes a card (a playthrough found no hint here; the card is the one focused). */}
            <div className="gx-modal-sub" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: ".2em .6em" }} data-testid="levelup-hint">
              <span>Choose an upgrade.</span>
              <ConfirmPrompt text="to take it" />
            </div>
          </div>
        </div>
        <div className="gx-cards" ref={ref}>
          {state.draft.map((id, i) => {
            const u = spec.upgrades.find((x) => x.id === id);
            const have = state.player.upgrades[id] ?? 0;
            const max = u?.maxStacks ?? 1;
            return (
              <button
                key={`${key}:${id}:${i}`}
                type="button"
                className="gx-btn gx-card"
                {...navAttr}
                onClick={() => {
                  if (picked === key) return;
                  setPicked(key);
                  sound("ui_select");
                  send({ type: "pick_upgrade", index: i });
                }}
              >
                <span className="gx-card-icon"><Icon name={statIcon(u?.stat ?? "")} /></span>
                <span style={{ display: "flex", flexDirection: "column", gap: ".3em", alignItems: "inherit", minWidth: 0, flex: 1 }}>
                  <span className="gx-card-name">{u?.name ?? humanize(id)}</span>
                  <span className="gx-card-desc">{u?.desc ?? ""}</span>
                  <span className="gx-card-stacks" aria-label={`${have} of ${max}`}>
                    {have === 0 ? <span className="gx-new">New</span> : null}
                    {max > 1 ? Array.from({ length: max }, (_, k) => (
                      <i key={k} className={`gx-star${k < have ? " is-on" : k === have ? " is-next" : ""}`} />
                    )) : null}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------- dead */

/** Said on the down card of a game with one life, in place of "Try again". */
export const PERMADEATH_DOWN = "You had one life. The run ends here.";
/** #220: a game with run worlds (meta.runs): Play again starts the next run in another world. */
export const RUNS_DOWN = "You had one life. The run ends here; the next one starts in rebuilt rooms.";

export function DeadScreen({ active }: { active: boolean }): ReactElement {
  const { spec, state, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const sent = useRef(false);
  const respawn = () => {
    if (sent.current) return;
    sent.current = true;
    sound("ui_select");
    send({ type: "respawn" });
  };
  useMenu(ref, { active, guardMs: 600 });
  // #134: the heading and the count fit the cause; never "You fell" for spikes or a foe.
  const title = deathScreenTitle(state);
  const line = deathScreenText(spec, state);
  const down = timesDownText(state.stats.deaths);
  return (
    <div className="gx-screen gx-dead" ref={ref} role="dialog" aria-label={title}>
      <h2 className="gx-dead-title gx-display">{title}</h2>
      {line ? <p className="gx-dead-sub">{line}</p> : null}
      {/* Round C, #224: with one life there is nothing to try again from here (the sim ends the run and the end card
          offers the restart), so the card offers no button that does nothing; it says what happens next. */}
      {spec.lose.death === "permadeath" ? (
        <p className="gx-dead-sub" data-gx-permadeath-down="">{spec.meta.runs ? RUNS_DOWN : PERMADEATH_DOWN}</p>
      ) : (
        <button type="button" className="gx-btn" {...navAttr} onClick={respawn} style={{ minWidth: "12em" }}>
          <Icon name="restart" /> Try again
        </button>
      )}
      {down ? <p className="gx-dead-sub" style={{ fontSize: ".8em", fontStyle: "normal", opacity: 0.6 }}>{down}</p> : null}
    </div>
  );
}

/* ---------------------------------------------------------------- won/lost */

/**
 * The end card's gate (#154): counts the frames the card is drawn and remembers the keydown
 * being dispatched, so a confirm from the input layer can be traced to its key and its time.
 * The capture listener runs before the input layer's own (window, bubble) listener, which
 * emits the confirm in the same dispatch; the key is forgotten once that dispatch is over.
 */
function useEndGate(): () => boolean {
  const gate = useRef(new EndGate());
  const key = useRef<ConfirmKey | null>(null);
  useEffect(() => {
    gate.current.open(performance.now());
    let raf = 0;
    const tick = () => {
      gate.current.frame();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const onKey = (e: KeyboardEvent) => {
      const k: ConfirmKey = { code: e.code, at: e.timeStamp, repeat: e.repeat };
      key.current = k;
      setTimeout(() => {
        if (key.current === k) key.current = null;
      }, 0);
    };
    window.addEventListener("keydown", onKey, { capture: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKey, { capture: true });
    };
  }, []);
  return () => gate.current.allows(performance.now(), key.current);
}

export function EndScreen({ active, onRestart }: { active: boolean; onRestart(): void }): ReactElement {
  const { spec, state, notices, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const won = state.mode === "won";
  const canConfirm = useEndGate();
  useMenu(ref, { active, canConfirm });
  const text = notices.endText || (won ? spec.win.text : spec.lose.text);
  // #134: only the numbers that fit the game played (no kills for a game without fights).
  const stats = endStats(spec, state);
  return (
    <div className="gx-screen" style={{ background: "#000" }}>
      <TitleBackdrop dim />
      <div className="gx-screen gx-scrim" style={{ animation: "none" }}>
        <div className={`gx-panel gx-modal gx-end${won ? "" : " is-lost"}`} ref={ref} role="dialog" aria-label={won ? "Victory" : "Game over"}>
          <span className="gx-end-kicker">{won ? "Victory" : "Game over"}</span>
          <h2 className="gx-modal-title gx-display" style={{ fontSize: "2.2em" }}>{spec.meta.title}</h2>
          {won && notices.endTitle ? <p className="gx-end-title" style={{ margin: 0, fontWeight: 800, fontSize: "1.25em", color: "var(--gx-accent)" }}>{notices.endTitle}</p> : null}
          {text ? <p className="gx-end-text">{text}</p> : null}
          <div className="gx-stats">
            {stats.map(([k, v]) => (
              <div key={k} className="gx-stat"><span className="gx-stat-v">{v}</span><span className="gx-stat-k">{k}</span></div>
            ))}
          </div>
          <button type="button" className="gx-btn" {...navAttr} style={{ minWidth: "14em" }} onClick={() => { sound("ui_select"); onRestart(); }}>
            <Icon name="restart" /> Play again
          </button>
        </div>
      </div>
    </div>
  );
}
