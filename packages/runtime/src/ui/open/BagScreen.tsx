/**
 * Items and crafting (menus "inventory" and "craft"). Items is a grid with counts;
 * block items can be placed from here. Crafting lists recipes by the station they
 * need, craftable first, each with its inputs (held / needed) and one sentence on
 * what is missing ("You need 2 more Stone", "Needs a Furnace nearby").
 */
import { useMemo, useRef, useState, type ReactElement } from "react";
import { useHud } from "../context";
import { useMenu, NAV_ATTR } from "../nav";
import { Glyph } from "../Glyph";
import { UI_ATTR, SCROLL_ATTR } from "../../input/dom";
import { ITEM_KIND_LINE, OwIcon, OwItemIcon } from "./icons";
import { OpenKey } from "./keys";
import { inventoryCells, recipeGroups, type RecipeRow } from "./crafting";
import { MenuTabs } from "./Tabs";

const navAttr = { [NAV_ATTR]: "" };
const uiAttr = { [UI_ATTR]: "" };

function Recipe({ row, auto }: { row: RecipeRow; auto: boolean }): ReactElement {
  const { send, sound } = useHud();
  const make = (n: number) => {
    sound("ui_select");
    send({ type: "craft", recipe: row.recipe.id, n });
  };
  const five = row.ready && row.max >= 5;
  return (
    <div className={`gx-ow-recipe${row.ready ? " is-ready" : ""}`}>
      <span className="gx-shop-icon"><OwItemIcon item={row.recipe.item} /></span>
      <span className="gx-ow-rbody">
        <span className="gx-shop-name">{row.name}{row.recipe.n > 1 ? <small> ×{row.recipe.n}</small> : null}</span>
        <span className="gx-ow-inputs">
          {row.inputs.map((i) => (
            <span key={i.item} className={`gx-ow-in${i.have < i.need ? " is-short" : ""}`} aria-label={`${i.need} ${i.name}, you have ${i.have}`}>
              <OwItemIcon item={i.item} /><b>{i.need}</b> {i.name} <small>have {Math.min(i.have, 999)}</small>
            </span>
          ))}
        </span>
        <span className={`gx-ow-rstatus${row.ready ? " is-ok" : ""}`}>{row.status}</span>
      </span>
      <span className="gx-ow-make">
        <button type="button" className="gx-btn gx-ow-mk" {...navAttr} {...(auto ? { "data-gx-autofocus": "" } : {})} aria-disabled={!row.ready} aria-label={`Make 1 ${row.name}`}
          onClick={() => row.ready && make(1)}>Make 1</button>
        <button type="button" className="gx-btn gx-ow-mk" {...navAttr} aria-disabled={!five} aria-label={`Make 5 ${row.name}`}
          onClick={() => five && make(5)}>Make 5</button>
      </span>
    </div>
  );
}

function Crafting(): ReactElement {
  const { state, spec } = useHud();
  const groups = useMemo(() => recipeGroups(spec, state.player.inventory, state.open?.recipes ?? []), [spec, state.player.inventory, state.open?.recipes]);
  if (!groups.length) return <p className="gx-ow-empty">You do not know any recipes yet.</p>;
  const first = groups.flatMap((g) => g.rows).find((r) => r.ready)?.recipe.id;
  return (
    <div className="gx-ow-craft" {...{ [SCROLL_ATTR]: "" }}>
      {groups.map((g) => (
        <section key={g.station || "hand"} className="gx-ow-group">
          <h3 className="gx-ow-gtitle">
            <OwIcon name={g.station ? "hammer" : "bag"} />{g.title}
            {g.station ? <span className={`gx-ow-near${g.near ? " is-on" : ""}`}>{g.near ? "In reach" : "Not in reach"}</span> : null}
          </h3>
          {g.rows.map((r) => <Recipe key={r.recipe.id} row={r} auto={r.recipe.id === first} />)}
        </section>
      ))}
    </div>
  );
}

function Items(): ReactElement {
  const { state, spec, send, sound } = useHud();
  const cells = inventoryCells(spec, state.player.inventory);
  const [sel, setSel] = useState<string | null>(null);
  const cur = cells.find((c) => c.item === sel) ?? cells[0];
  if (!cells.length) return <p className="gx-ow-empty">Your bag is empty. Things you pick up, mine or make appear here.</p>;
  return (
    <div className="gx-ow-items">
      <div className="gx-ow-grid" {...{ [SCROLL_ATTR]: "" }}>
        {cells.map((c, i) => (
          <button key={c.item} type="button" className={`gx-btn gx-ow-cell${cur?.item === c.item ? " is-sel" : ""}`} {...navAttr}
            {...(i === 0 ? { "data-gx-autofocus": "" } : {})}
            aria-label={`${c.name}, ${c.n}`} onFocus={() => setSel(c.item)} onClick={() => setSel(c.item)}>
            <OwItemIcon item={c.item} />
            <span className="gx-ow-cell-name">{c.name}</span>
            <span className="gx-ow-cell-n">{c.n}</span>
          </button>
        ))}
      </div>
      {cur ? (
        <div className="gx-ow-detail">
          <div className="gx-shop-name">{cur.name} <small>× {cur.n}</small></div>
          {cur.desc ? <p className="gx-shop-desc">{cur.desc}</p> : null}
          {ITEM_KIND_LINE[cur.kind] ? <p className="gx-shop-desc">{ITEM_KIND_LINE[cur.kind]}</p> : null}
          {cur.placeable ? (
            <button type="button" className="gx-btn gx-ow-primary" {...navAttr} onClick={() => {
              sound("ui_select");
              send({ type: "menu", menu: "" });
              send({ type: "build", item: cur.item });
            }}>
              <OwIcon name="block" />Place it <OpenKey action="build" />
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export function BagScreen({ active }: { active: boolean }): ReactElement {
  const { state, send, sound } = useHud();
  const ref = useRef<HTMLDivElement>(null);
  const menu = state.open?.menu === "craft" ? "craft" : "inventory";
  const close = () => {
    sound("ui_back");
    send({ type: "menu", menu: "" });
  };
  useMenu(ref, { active, onBack: close, onMove: () => sound("ui_move") });
  return (
    <div className="gx-screen gx-scrim" {...uiAttr}>
      <div className="gx-panel gx-modal gx-ow-bag" ref={ref} role="dialog" aria-label={menu === "craft" ? "Crafting" : "Items"}>
        <div className="gx-ow-mapbar">
          <MenuTabs current={menu} />
          <span className="gx-ow-where" />
          <button type="button" className="gx-btn gx-ow-close" {...navAttr} onClick={close}>
            Close <OpenKey action="bag" /><Glyph action="back" />
          </button>
        </div>
        {menu === "craft" ? <Crafting /> : <Items />}
      </div>
    </div>
  );
}
