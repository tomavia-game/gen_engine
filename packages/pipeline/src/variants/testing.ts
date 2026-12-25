import type { GameBundle } from "@gen/spec";
import type { ReverifyResult } from "../rebalance";
import type { RepoFiles } from "./files";

export function memoryFiles(initial: Record<string, string> = {}): RepoFiles & { files: Map<string, string> } {
  const files = new Map(Object.entries(initial));
  return {
    root: "/memory",
    files,
    read: (p) => files.get(p) ?? null,
    write: (p, text) => void files.set(p, text),
    remove: (p) => void files.delete(p),
    list: (dir) => [...new Set([...files.keys()].filter((k) => k.startsWith(`${dir}/`)).map((k) => k.slice(dir.length + 1).split("/")[0]!))].sort(),
  };
}

export const passingVerify = async (bundle: GameBundle): Promise<ReverifyResult> => ({
  ok: true,
  bundle: { ...bundle, balance: { ...bundle.balance, "test.proved": 1 } },
  notes: ["test verification: proved"],
});
