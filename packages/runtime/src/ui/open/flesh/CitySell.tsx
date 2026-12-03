/**
 * C1 selling: the Sell tab of a shop in an open world (docs/FLESHOUT.md). The offers
 * come from the sim's own `sellOffers`, so the list shows exactly what the shop buys
 * and at the price the sim pays (never quest items, keys or the last tool of a kind).
 */
import type { ReactElement } from "react";
import { sellOffers } from "@gen/sim/open/city/sell";
import { useHud } from "../../context";
import { NAV_ATTR } from "../../nav";
import { ItemIcon } from "../../play/Status";

const navAttr = { [NAV_ATTR]: "" };

export type ShopTab = "buy" | "sell";


export function ShopTabs({ tab, onTab }: { tab: ShopTab; onTab(t: ShopTab): void }): ReactElement {
  const { sound } = useHud();
  const pick = (t: ShopTab) => {
    if (t === tab) return;
    sound("ui_move");
    onTab(t);
  };
  return (
    <div className="gx-city-tabs" role="tablist">
      {(["buy", "sell"] as const).map((t) => (
        <button key={t} type="button" role="tab" aria-selected={tab === t} className={`gx-btn gx-city-tab${tab === t ? " is-on" : ""}`} {...navAttr} onClick={() => pick(t)}>
          {t === "buy" ? "Buy" : "Sell"}
        </button>
      ))}
    </div>
  );
}

export function SellList(): ReactElement {
  const { state, spec, send, sound } = useHud();
  const shop = state.shop;
  const stock = spec.npcs.find((n) => n.id === shop?.npc)?.shop ?? [];
  const offers = shop ? sellOffers(spec, state.player.inventory, stock) : [];
  const cur = spec.progression.currency;
  if (!offers.length) return <div className="gx-shop-list gx-city-empty">You have nothing this shop will buy.</div>;
  return (
    <div className="gx-shop-list" data-gx-scroll="">
      {offers.map((o) => {
        const item = spec.items.find((i) => i.id === o.item);
        const name = item?.name ?? o.item;
        return (
          <button
            key={o.item}
            type="button"
            className="gx-btn gx-shop-row"
            {...navAttr}
            aria-label={`Sell one ${name} for ${o.price}. You have ${o.n} to sell.`}
            onClick={() => {
              sound("ui_select");
              send({ type: "shop_sell", item: o.item, n: 1 });
            }}
          >
            <span className="gx-shop-icon"><ItemIcon item={o.item} /></span>
            <span style={{ minWidth: 0 }}>
              <span className="gx-shop-name">{name}<span className="gx-owned">{o.n} to sell</span></span>
              <span className="gx-shop-desc">Sell one for {o.price}.</span>
            </span>
            <span className="gx-price">{cur ? <ItemIcon item={cur} /> : null}+{o.price}</span>
          </button>
        );
      })}
    </div>
  );
}
