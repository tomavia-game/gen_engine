/**
 * Objectives where the guide has no single place to point: the bot's own skills take
 * over. Everything else follows the guide (director.ts).
 */
import type { Objective } from "@gen/spec";
import type { OpenBot } from "./bot";
import type { Goal } from "./types";

export function skillGoal(bot: OpenBot, quest: string, o: Objective): Goal | null {
  void quest;
  const st = bot.state;
  switch (o.type) {
    case "escape":
      if ((st.open?.wanted?.level ?? 0) > 0) return { kind: "escape", why: "lose the wanted level" };
      return null;
    default:
      return null;
  }
}
