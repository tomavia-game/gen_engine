import { sig3 } from "../aggregate/util";

export const UNKNOWN = "unknown";
const ID = /^[A-Za-z0-9_.:#-]{1,48}$/;
const ISO = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?Z?)?$/;

export const safeId = (id: string | undefined): string => (id !== undefined && ID.test(id) ? id : UNKNOWN);
export const safeTime = (t: string): string => (ISO.test(t) ? t : UNKNOWN);

export function plain(text: string, max = 100): string {
  const flat = text.replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/[`<>@[\]|*\\#]/g, "").replace(/:\/\//g, " ").replace(/\s+/g, " ").trim();
  return flat.length > max ? `${flat.slice(0, max - 3).trimEnd()}...` : flat;
}

export const num = (n: number): string => String(sig3(n));
export const secondsText = (s: number): string => (s >= 600 ? `${num(s / 60)} minutes` : `${num(s)} seconds`);
export const plural = (n: number, one: string, many = `${one}s`): string => `${num(n)} ${n === 1 ? one : many}`;
export const percent = (part: number, whole: number): string => `${whole > 0 ? Math.round((100 * part) / whole) : 0}%`;

export function listed(items: readonly string[], joiner = "and"): string {
  if (items.length < 2) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ${joiner} ${items[items.length - 1]!}`;
}

export function median(values: readonly number[]): number {
  if (!values.length) return 0;
  const v = [...values].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m]! : (v[m - 1]! + v[m]!) / 2;
}

export function tally<T extends string>(items: readonly T[]): [T, number][] {
  const m = new Map<T, number>();
  for (const x of items) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
}

export const tallyText = (rows: readonly (readonly [string, number])[]): string => rows.map(([k, n]) => `${k} ${num(n)}`).join(", ");
