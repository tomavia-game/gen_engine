/** Tabs across the full-screen menus: Map, Items and Crafting. Switching sends the `menu` command. */
import type { ReactElement } from "react";
import type { OpenMenu } from "@gen/spec";
import { useHud } from "../context";
import { NAV_ATTR } from "../nav";
import { OwIcon, type OwIconName } from "./icons";

export function MenuTabs({ current }: { current: OpenMenu }): ReactElement {
  const { spec, send, sound } = useHud();
  const tabs: { menu: OpenMenu; label: string; icon: OwIconName }[] = [
    { menu: "map", label: "Map", icon: "map" },
    { menu: "inventory", label: "Items", icon: "bag" },
  ];
  if (spec.recipes?.length) tabs.push({ menu: "craft", label: "Crafting", icon: "hammer" });
  return (
    <div className="gx-ow-tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.menu} type="button" role="tab" aria-selected={t.menu === current} className={`gx-btn gx-ow-tab${t.menu === current ? " is-on" : ""}`}
          {...{ [NAV_ATTR]: "" }}
          onClick={() => {
            if (t.menu === current) return;
            sound("ui_move");
            send({ type: "menu", menu: t.menu });
          }}>
          <OwIcon name={t.icon} />{t.label}
        </button>
      ))}
    </div>
  );
}
