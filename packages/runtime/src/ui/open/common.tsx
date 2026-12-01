/** Small pieces shared by the open-world HUD and its screens. */
import { useCallback, type ReactElement } from "react";
import { useHud } from "../context";
import { Icon, weaponKindIcon } from "../icons";
import { resolveSlot } from "../assets";
import { SpriteImg } from "../SlotImage";
import type { OpenAction } from "./keys";
import { OwIcon } from "./icons";

export function WeaponIcon({ id }: { id: string }): ReactElement {
  const { assets, spec } = useHud();
  const img = resolveSlot(assets, `weapon:${id}`);
  if (img) return <SpriteImg img={img} />;
  const kind = spec.weapons.find((w) => w.id === id)?.kind ?? "";
  // No sprite: a drawn glyph by kind, never another item's art.
  if (kind.startsWith("ranged")) return <OwIcon name="gun" />;
  return <Icon name={weaponKindIcon(kind)} />;
}

/**
 * What the map, items, build and weapon controls do. Menus toggle: the same control
 * that opened one closes it. Build mode picks the first block item held, or says
 * plainly that there is nothing to build with yet.
 */
export function useMenuActions(): (a: OpenAction) => void {
  const { state, spec, send, sound, notices } = useHud();
  const open = state.open;
  const menu = open?.menu ?? null;
  const building = !!open?.build;
  const inv = state.player.inventory;
  return useCallback((a: OpenAction) => {
    if (!open) return;
    const bag = spec.recipes?.length ? "craft" : "inventory";
    switch (a) {
      case "map":
        sound(menu === "map" ? "ui_back" : "ui_select");
        send({ type: "menu", menu: menu === "map" ? "" : "map" });
        break;
      case "bag":
        sound(menu === "craft" || menu === "inventory" ? "ui_back" : "ui_select");
        send({ type: "menu", menu: menu === "craft" || menu === "inventory" ? "" : bag });
        break;
      case "wheel":
        if (!spec.open?.arsenal) return;
        sound(menu === "weapons" ? "ui_back" : "ui_select");
        send({ type: "menu", menu: menu === "weapons" ? "" : "weapons" });
        break;
      case "build": {
        if (building) {
          sound("ui_back");
          send({ type: "build", item: "" });
          break;
        }
        const item = spec.items.find((i) => i.kind === "block" && (inv[i.id] ?? 0) > 0);
        if (item) {
          sound("ui_select");
          send({ type: "build", item: item.id });
        } else {
          notices.push("hint", {
            key: "hint:nothing-to-build",
            title: "You have nothing to build with yet. Make walls, a workbench or a bed in the crafting menu first.",
          });
        }
        break;
      }
    }
  }, [open, menu, building, inv, spec, send, sound, notices]);
}
