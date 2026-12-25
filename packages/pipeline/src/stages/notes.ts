import { notesBlock } from "../prompts/story";

export function withNotes(user: string, notes: string | undefined): string {
  const fresh = (notes ?? "").split("\n").map((l) => l.trim()).filter((l) => l && !user.includes(l)).join("\n");
  const block = notesBlock(fresh || undefined);
  return block ? `${user}\n\n${block}` : user;
}
