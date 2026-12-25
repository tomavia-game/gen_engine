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
import { flowPlan } from "../kits/flow";
import { Dress } from "../kits/made/Dress";
import { MadeEnd } from "../kits/made/MadeEnd";

const navAttr = { [NAV_ATTR]: "" };

export function ShopScreen({ active }: { active: boolean }): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const shop = state.shop;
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
        <Dress at="sheet" />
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
                aria-label={`${item?.name ?? s.item}, ${s.price}${s.affordable ? "" : ", you cannot afford it"}`}
                onClick={() => {
                  if (!s.affordable) return;
                  sound("ui_select");
                  send({ type: "shop_buy", item: s.item });
                }}
              >
                <span className="gx-shop-icon"><ItemIcon item={s.item} /></span>
                <span style={{ minWidth: 0 }}>
                  <span className="gx-shop-name">{item?.name ?? humanize(s.item)}{owned ? <span className="gx-owned">you have {owned}</span> : null}</span>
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

export function LevelUpScreen({ active, onPause }: { active: boolean; onPause(): void }): ReactElement | null {
  const { state, spec, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const key = state.draft.join(",");
  useMenu(ref, { active: active && state.draft.length > 0, horizontal: true, guardMs: 450, onBack: onPause, onMove: () => sound("ui_move") });
  if (!state.draft.length) return null;
  return (
    <div className="gx-screen gx-scrim">
      <div className="gx-panel gx-modal gx-levelup" role="dialog" aria-label="Level up">
        <Dress at="sheet" />
        <div className="gx-modal-head">
          <div>
            <h2 className="gx-modal-title gx-display">{spec.progression.xp ? `Level ${state.player.level}` : "Your reward"}</h2>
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

export const PERMADEATH_DOWN = "You had one life, so this run is over.";
export const RUNS_DOWN = "You had one life, so this run is over. The next one has different rooms and enemies.";

export function DeadScreen({ active }: { active: boolean }): ReactElement {
  const { spec, state, send, sound, kit } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const sent = useRef(false);
  const fast = !!kit && kit.def.id !== "classic";
  const respawn = () => {
    if (sent.current) return;
    sent.current = true;
    sound("ui_select");
    send({ type: "respawn" });
  };
  useMenu(ref, { active, guardMs: flowPlan(kit).deadGuardMs });
  const title = deathScreenTitle(state);
  const line = deathScreenText(spec, state);
  const down = timesDownText(state.stats.deaths);
  return (
    <div className="gx-screen gx-dead" ref={ref} role="dialog" aria-label={title}>
      <Dress at="dead" />
      <h2 className="gx-dead-title gx-display">{title}</h2>
      {line ? <p className="gx-dead-sub">{line}</p> : null}
      {spec.lose.death === "permadeath" ? (
        <p className="gx-dead-sub" data-gx-permadeath-down="">{spec.meta.runs ? RUNS_DOWN : PERMADEATH_DOWN}</p>
      ) : (
        <button type="button" className="gx-btn" {...navAttr} {...(fast ? { "data-gx-autofocus": "" } : {})} onClick={respawn} style={{ minWidth: "12em" }}>
          <Icon name="restart" /> Try again
        </button>
      )}
      {down ? <p className="gx-dead-sub" style={{ fontSize: ".8em", fontStyle: "normal", opacity: 0.6 }}>{down}</p> : null}
    </div>
  );
}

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

export const OTHER_ENDINGS = "This story can end in other ways.";

export function EndScreen({ active, onRestart }: { active: boolean; onRestart(): void }): ReactElement {
  const { spec, state, notices, sound, kit } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const won = state.mode === "won";
  const canConfirm = useEndGate();
  useMenu(ref, { active, canConfirm });
  const ending = state.ending;
  const text = ending?.text || notices.endText || (won ? spec.win.text : spec.lose.text);
  const why = ending?.why ?? [];
  const others = ending && (spec.endings?.length ?? 0) > 1 ? OTHER_ENDINGS : "";
  const stats = endStats(spec, state);
  const again = (
    <button type="button" className="gx-btn" {...navAttr} style={{ minWidth: "14em" }} onClick={() => { sound("ui_select"); onRestart(); }}>
      <Icon name="restart" /> Play again
    </button>
  );
  const motif = kit?.design?.motif;
  if (motif) {
    const title = ending?.title || (won ? notices.endTitle || "You did it" : "It is over");
    return (
      <div className="gx-screen gx-end-made" data-tone={ending?.tone ?? (won ? "bright" : "dark")}>
        <TitleBackdrop dim />
        <div className={`gx-end-host${won ? "" : " is-lost"}`} ref={ref} data-gx-scroll="" role="dialog" aria-label={won ? "Victory" : "Game over"}>
          <MadeEnd motif={motif} parts={{ won, game: spec.meta.title, title, text, tone: ending?.tone ?? null, why, others, stats, again }} />
        </div>
      </div>
    );
  }
  return (
    <div className="gx-screen" style={{ background: "#000" }}>
      <TitleBackdrop dim />
      <div className="gx-screen gx-scrim" style={{ animation: "none" }}>
        <div className={`gx-panel gx-modal gx-end${won ? "" : " is-lost"}`} ref={ref} role="dialog" aria-label={won ? "Victory" : "Game over"}>
          <span className="gx-end-kicker">{ending ? "The end" : won ? "Victory" : "Game over"}</span>
          <h2 className="gx-modal-title gx-display" style={{ fontSize: "2.2em" }}>{spec.meta.title}</h2>
          {ending?.title || (won && notices.endTitle) ? <p className="gx-end-title" style={{ margin: 0, fontWeight: 800, fontSize: "1.25em", color: "var(--gx-accent)" }}>{ending?.title || notices.endTitle}</p> : null}
          {text ? <p className="gx-end-text">{text}</p> : null}
          {why.length ? <ul className="en-why">{why.map((w) => <li key={w}>{w}</li>)}</ul> : null}
          {others ? <p className="en-others">{others}</p> : null}
          <div className="gx-stats">
            {stats.map(([k, v]) => (
              <div key={k} className="gx-stat"><span className="gx-stat-v">{v}</span><span className="gx-stat-k">{k}</span></div>
            ))}
          </div>
          {again}
        </div>
      </div>
    </div>
  );
}
