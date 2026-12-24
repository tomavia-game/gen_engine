import { HUMAN_SHOP, type Difficulty, type GameSpec, type Issue } from "@gen/spec";
import type { Wallet, WalletMark } from "../bot";
import { issue } from "../shared";

export interface ShopCheck {
  difficulty: Difficulty;
  who: string;
  fix: boolean;
  won: boolean;
}

const lower = (s: string) => s.toLowerCase();

export function namedGoods(spec: GameSpec): Set<string> {
  const text = lower([
    spec.brief.loop, spec.brief.fantasy, spec.brief.twist, ...spec.brief.checklist.map((c) => c.text), spec.meta.tagline, spec.meta.synopsis,
  ].join(" \n "));
  const out = new Set<string>();
  const cur = spec.progression.currency;
  for (const n of spec.npcs) {
    for (const e of n.shop) {
      const it = spec.items.find((i) => i.id === e.item);
      if (!it || it.id === cur || it.kind === "currency" || it.name.trim().length < 3) continue;
      const name = lower(it.name.trim());
      const at = text.indexOf(name);
      if (at >= 0 && !/[a-z0-9]/.test(text[at - 1] ?? " ") && !/[a-z0-9]/.test(text[at + name.length] ?? " ")) out.add(it.id);
    }
  }
  return out;
}

function earnedBy(wallet: Wallet, region: string): { earned: number; by: string } | null {
  const met = wallet.marks.findIndex((m) => m.kind === "region" && m.id === region);
  if (met < 0) return null;
  const boss = wallet.marks.slice(met + 1).find((m) => m.kind === "boss");
  return boss ? { earned: boss.earned ?? boss.peak, by: `before the fight with ${boss.id}` } : { earned: wallet.earned ?? wallet.peak, by: "in the whole playthrough" };
}

export function shopPriceIssues(spec: GameSpec, wallet: Wallet, o: ShopCheck): Issue[] {
  const out: Issue[] = [];
  const cur = wallet.currency;
  if (!cur || spec.open) return out;
  const t = HUMAN_SHOP[o.difficulty];
  const wants = new Map<string, WalletMark>();
  for (const m of wallet.marks) if (m.kind === "want" && !wants.has(m.id)) wants.set(m.id, m);
  const named = namedGoods(spec);

  for (const [item, m] of wants) {
    const ni = spec.npcs.findIndex((n) => n.id === m.npc && n.shop.some((e) => e.item === item));
    if (ni < 0) continue;
    const si = spec.npcs[ni]!.shop.findIndex((e) => e.item === item);
    const price = spec.npcs[ni]!.shop[si]!.price;
    const held = m.held ?? 0;
    const target = Math.floor(held * t.need);
    if (price <= Math.max(target, 0) || price <= 0) continue;
    const short = price > held;
    const code = short ? "human.shop_unaffordable" : "human.shop_tight";
    const said = short
      ? `${item} is needed on the way, but when the ${o.who} profile first needed it (at ${Math.round(m.seconds ?? 0)} s) it held ${held} ${cur} and ${item} costs ${price}: it had to go and earn the rest first.`
      : `${item} is needed on the way and costs ${price} ${cur}; the ${o.who} profile held ${held} when it first needed it, which leaves nothing for anything else (a ${o.difficulty} game asks for at most ${Math.round(t.need * 100)}% of it).`;
    const path = `npcs[${ni}].shop[${si}].price`;
    out.push(issue(code, path, said, `If ${item} should be bought on the way without saving up first, lower its price to ${Math.max(1, target)} or less, or pay more ${cur} before it is needed.`));
  }
  if (!o.won) return out;

  spec.npcs.forEach((n, ni) => {
    n.shop.forEach((e, si) => {
      if (!named.has(e.item) || wants.has(e.item) || e.price <= 0) return;
      const got = earnedBy(wallet, n.region);
      if (!got) return;
      const target = Math.floor(got.earned * t.named);
      if (e.price <= target) return;
      const said = `${e.item} is named in the brief and costs ${e.price} ${cur} at ${n.id}, but the ${o.who.endsWith("bot") ? o.who : `${o.who} profile`} took in only ${got.earned} ${cur} ${got.by} (a ${o.difficulty} game prices it at most ${Math.round(t.named * 100)}% of that), so the purchase the game promises is out of reach.`;
      const path = `npcs[${ni}].shop[${si}].price`;
      if (o.fix && target >= 1) {
        const old = e.price;
        e.price = target;
        const i = issue("human.shop_named", path, `${said} Lowered the price from ${old} to ${target}.`,
          `If ${old} mattered, give enemies in ${n.region} and the regions after it a richer ${cur} drop or put ${cur} in chests and quest rewards, and restore it.`);
        i.fixed = true;
        out.push(i);
      } else {
        out.push(issue("human.shop_named", path, said, `Lower ${e.item}'s price to ${Math.max(1, target)} or less, or pay more ${cur} before ${got.by.replace(/^before the fight with /, "")}.`));
      }
    });
  });

  const stock = spec.npcs.reduce((a, n) => a + n.shop.reduce((b, e) => b + Math.max(0, e.price), 0), 0);
  const earned = wallet.earned ?? 0;
  if (stock > 0 && earned > stock * t.rich) {
    const ni = spec.npcs.findIndex((n) => n.shop.length > 0);
    out.push(issue("human.shop_cheap", ni >= 0 ? `npcs[${ni}].shop` : "", `The ${o.who} profile took in ${earned} ${cur} over the game; everything the shops sell costs ${stock} together, so money stops mattering early.`,
      `Raise the prices of the better goods, add goods worth saving for, or pay less ${cur} (lower reward tiers, rarer drops).`));
  }
  return out;
}
