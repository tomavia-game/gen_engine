import { createHash } from "node:crypto";
import { parseSpec, SIM_VERSION, type GameBundle, type GameSpec, type ResolvedAssets, type VariantMark } from "@gen/spec";
import { FIXTURES } from "@gen/spec/fixtures";
import { settleGenVersion } from "../compile/gen";

export const SET_ID = /^[a-z0-9][a-z0-9-]{1,22}[a-z0-9]$/;
export const VARIANT_KEY = /^[A-Z][0-9]?$/;
export const SET_FILE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,60}\.json$/;
export const SET_LIMITS = { name: 40, tag: 8, question: 140, title: 30, label: 24, note: 120, minVariants: 2, maxVariants: 8 } as const;

export type Patch = Record<string, unknown>;

export interface Variant {
  key: string;
  label: string;
  note?: string;
  patch?: Patch;
  spec?: string;
}

export interface VariantSet {
  id: string;
  name: string;
  tag: string;
  question: string;
  base: { fixture: string } | { path: string };
  title?: string;
  patch?: Patch;
  rules: "current" | "stored";
  example: boolean;
  variants: Variant[];
}

export class SetError extends Error {
  constructor(readonly issues: string[]) {
    super(issues.join("; "));
    this.name = "SetError";
  }
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export function parseSet(id: string, raw: unknown): VariantSet {
  const issues: string[] = [];
  if (!SET_ID.test(id)) issues.push(`the folder name "${id}" must be 3 to 24 lowercase letters, digits or hyphens`);
  if (!isObject(raw)) throw new SetError([...issues, "set.json must hold an object"]);
  const known = new Set(["name", "tag", "question", "base", "title", "patch", "rules", "example", "variants"]);
  for (const k of Object.keys(raw)) if (!known.has(k)) issues.push(`unknown field "${k}"`);
  const text = (where: string, v: unknown, max: number, optional = false): string => {
    if (v === undefined && optional) return "";
    if (typeof v !== "string" || !v.trim()) issues.push(`${where} must be text`);
    else if (v.trim().length > max) issues.push(`${where} is longer than ${max} characters`);
    else if (/[\n\r\t]/.test(v)) issues.push(`${where} must be one line`);
    else return v.trim();
    return "";
  };
  const patch = (where: string, v: unknown): Patch | undefined => {
    if (v === undefined) return undefined;
    if (!isObject(v)) issues.push(`${where} must be an object`);
    else return v;
    return undefined;
  };
  const name = text("name", raw.name, SET_LIMITS.name);
  const tag = text("tag", raw.tag, SET_LIMITS.tag);
  if (tag && !/^[A-Za-z0-9]+$/.test(tag)) issues.push("tag must be one word of letters and digits");
  const question = text("question", raw.question, SET_LIMITS.question);
  const title = text("title", raw.title, SET_LIMITS.title, true);
  let base: VariantSet["base"] = { fixture: "" };
  if (isObject(raw.base) && typeof raw.base.fixture === "string" && Object.keys(raw.base).length === 1) {
    base = { fixture: raw.base.fixture };
    if (!FIXTURES[raw.base.fixture]) issues.push(`base.fixture "${raw.base.fixture}" is not one of ${Object.keys(FIXTURES).join(", ")}`);
  } else if (isObject(raw.base) && typeof raw.base.path === "string" && Object.keys(raw.base).length === 1) {
    base = { path: raw.base.path };
    if (!repoPath(raw.base.path)) issues.push(`base.path "${raw.base.path}" must be a .json file inside the repo, written from the repo root`);
  } else issues.push('base must be { "fixture": "<id>" } or { "path": "<file>" }');
  if (raw.rules !== undefined && raw.rules !== "current" && raw.rules !== "stored") issues.push('rules must be "current" or "stored"');
  if (raw.example !== undefined && typeof raw.example !== "boolean") issues.push("example must be true or false");
  const variants: Variant[] = [];
  if (!Array.isArray(raw.variants) || raw.variants.length < SET_LIMITS.minVariants || raw.variants.length > SET_LIMITS.maxVariants) {
    issues.push(`variants must list ${SET_LIMITS.minVariants} to ${SET_LIMITS.maxVariants} entries`);
  } else {
    const seen = new Set<string>();
    raw.variants.forEach((v: unknown, i: number) => {
      const at = `variants[${i}]`;
      if (!isObject(v)) return void issues.push(`${at} must be an object`);
      for (const k of Object.keys(v)) if (!["key", "label", "note", "patch", "spec"].includes(k)) issues.push(`${at}: unknown field "${k}"`);
      const key = typeof v.key === "string" ? v.key : "";
      if (!VARIANT_KEY.test(key)) issues.push(`${at}.key must be one capital letter, optionally followed by one digit`);
      else if (seen.has(key)) issues.push(`${at}.key "${key}" is used twice`);
      seen.add(key);
      const label = text(`${at}.label`, v.label, SET_LIMITS.label);
      const note = text(`${at}.note`, v.note, SET_LIMITS.note, true);
      const own = patch(`${at}.patch`, v.patch);
      if (v.spec !== undefined && (typeof v.spec !== "string" || !SET_FILE.test(v.spec) || v.spec === "set.json")) issues.push(`${at}.spec must name a .json file in the set's folder`);
      variants.push({ key, label, ...(note ? { note } : {}), ...(own ? { patch: own } : {}), ...(typeof v.spec === "string" ? { spec: v.spec } : {}) });
    });
  }
  const shared = patch("patch", raw.patch);
  if (issues.length) throw new SetError(issues);
  return { id, name, tag, question, base, ...(title ? { title } : {}), ...(shared ? { patch: shared } : {}), rules: raw.rules === "stored" ? "stored" : "current", example: raw.example === true, variants };
}

function repoPath(p: string): boolean {
  return /\.json$/.test(p) && !p.startsWith("/") && !p.includes("\\") && !p.split("/").some((part) => part === ".." || part === "." || part === "");
}

export function mergePatch(target: unknown, patch: unknown): unknown {
  if (!isObject(patch)) return patch;
  const out: Record<string, unknown> = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}

export function lostPaths(patch: unknown, got: unknown, at = ""): string[] {
  if (patch === null || patch === undefined) return [];
  if (isObject(patch)) {
    if (!isObject(got)) return [at || "(the whole patch)"];
    return Object.entries(patch).flatMap(([k, v]) => lostPaths(v, got[k], at ? `${at}.${k}` : k));
  }
  if (Array.isArray(patch)) {
    if (!Array.isArray(got) || got.length !== patch.length) return [at];
    return patch.flatMap((v, i) => lostPaths(v, got[i], `${at}[${i}]`));
  }
  return patch === got ? [] : [at];
}

export function variantGameId(set: string, key: string): string {
  const n = BigInt(`0x${createHash("sha256").update(`variant:${set}/${key}`).digest("hex").slice(0, 24)}`);
  return `v${n.toString(36).padStart(19, "0").slice(-15)}`;
}

export function variantTitle(baseTitle: string, mark: Pick<VariantMark, "tag" | "key" | "label">): string {
  return `${baseTitle} · ${mark.tag} ${mark.key} · ${mark.label}`;
}

export function markOf(set: VariantSet, v: Variant): VariantMark {
  return { set: set.id, key: v.key, label: v.label, tag: set.tag, name: set.name, question: set.question, ...(v.note ? { note: v.note } : {}) };
}

export type ReadRepo = (path: string) => string | null;

export const setDir = (id: string) => `variants/${id}`;
export const builtPath = (id: string, key: string) => `${setDir(id)}/built/${key}.json`;
export const assetsPath = (id: string, hash: string) => `${setDir(id)}/built/assets.${hash}.json`;
export const reportPath = (id: string) => `${setDir(id)}/built/report.json`;

export function loadSet(id: string, read: ReadRepo): VariantSet {
  const text = read(`${setDir(id)}/set.json`);
  if (text === null) throw new SetError([`${setDir(id)}/set.json does not exist`]);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    throw new SetError([`${setDir(id)}/set.json is not JSON: ${String((err as Error).message).slice(0, 120)}`]);
  }
  try {
    return parseSet(id, raw);
  } catch (err) {
    if (err instanceof SetError) throw new SetError(err.issues.map((i) => `${setDir(id)}/set.json: ${i}`));
    throw err;
  }
}

interface Source {
  spec: unknown;
  assets?: ResolvedAssets;
  balance?: Record<string, number>;
}

function readGame(path: string, read: ReadRepo): Source {
  const text = read(path);
  if (text === null) throw new SetError([`${path} does not exist`]);
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch (err) {
    throw new SetError([`${path} is not JSON: ${String((err as Error).message).slice(0, 120)}`]);
  }
  if (isObject(raw) && isObject(raw.spec) && isObject(raw.spec.meta)) {
    const assets = isObject(raw.assets) && isObject(raw.assets.slots) && isObject(raw.assets.assets) ? (raw.assets as unknown as ResolvedAssets) : undefined;
    const balance = isObject(raw.balance) ? Object.fromEntries(Object.entries(raw.balance).filter((e): e is [string, number] => typeof e[1] === "number")) : undefined;
    return { spec: raw.spec, ...(assets ? { assets } : {}), ...(balance ? { balance } : {}) };
  }
  return { spec: raw };
}

export interface VariantInput {
  spec: GameSpec;
  assets?: ResolvedAssets;
  balance?: Record<string, number>;
  baseTitle: string;
  hash: string;
}

export function variantInput(set: VariantSet, key: string, read: ReadRepo): VariantInput {
  const v = set.variants.find((x) => x.key === key);
  if (!v) throw new SetError([`set ${set.id} has no variant ${key}`]);
  const base: Source = "fixture" in set.base ? { spec: structuredClone(FIXTURES[set.base.fixture]) } : readGame(set.base.path, read);
  const from: Source = v.spec ? readGame(`${setDir(set.id)}/${v.spec}`, read) : base;
  let raw = from.spec;
  if (set.rules === "current" && isObject(raw) && isObject(raw.meta)) raw = { ...raw, meta: { ...raw.meta, sim: SIM_VERSION } };
  raw = mergePatch(mergePatch(raw, set.patch ?? {}), v.patch ?? {});
  const patch = mergePatch(set.patch ?? {}, v.patch ?? {});
  let spec: GameSpec;
  try {
    spec = parseSpec(raw);
  } catch (err) {
    throw new SetError([`variant ${key} does not parse as a game: ${String((err as Error).message).replace(/\s+/g, " ").slice(0, 400)}`]);
  }
  const lost = lostPaths(patch, spec);
  if (lost.length) throw new SetError([`variant ${key}: the spec does not keep what the patch sets at ${lost.slice(0, 6).join(", ")} (not a field this build knows, or not a value it takes)`]);
  if (set.rules === "current") settleGenVersion(spec);
  const baseTitle = set.title ?? (isObject(base.spec) && isObject(base.spec.meta) && typeof base.spec.meta.title === "string" ? base.spec.meta.title : spec.meta.title);
  const stored = set.rules === "stored" && from.balance ? from.balance : undefined;
  const assets = from.assets ?? base.assets;
  const hash = createHash("sha256").update(JSON.stringify({ v: 1, spec, assets: assets ?? null, balance: stored ?? null })).digest("hex").slice(0, 32);
  return { spec, ...(assets ? { assets } : {}), ...(stored ? { balance: stored } : {}), baseTitle, hash };
}

export interface BuiltVariant {
  v: 1;
  set: string;
  key: string;
  gameId: string;
  input: string;
  proved: { sim: number; gen: number; seconds: number; notes: string[] };
  spec: GameSpec;
  balance: Record<string, number>;
  human?: GameBundle["human"];
  assets: string;
}

export interface BuildRow {
  key: string;
  label: string;
  gameId: string;
  outcome: "proved" | "static_ok" | "not_proved" | "invalid";
  seconds: number;
  codes?: string[];
  notes: string[];
}

export interface BuildReport {
  v: 1;
  set: string;
  rows: BuildRow[];
}

export function assetsHash(assets: ResolvedAssets): string {
  return createHash("sha256").update(JSON.stringify(assets)).digest("hex").slice(0, 12);
}

export function readBuilt(set: VariantSet, key: string, read: ReadRepo): { built: BuiltVariant; bundle: GameBundle } | null {
  const text = read(builtPath(set.id, key));
  if (text === null) return null;
  const built = JSON.parse(text) as BuiltVariant;
  if (built?.v !== 1 || built.set !== set.id || built.key !== key || typeof built.assets !== "string" || !/^[a-f0-9]{12}$/.test(built.assets)) throw new SetError([`${builtPath(set.id, key)} is not a built variant of this set`]);
  const assetsText = read(assetsPath(set.id, built.assets));
  if (assetsText === null) throw new SetError([`${assetsPath(set.id, built.assets)} is missing`]);
  const bundle: GameBundle = { spec: parseSpec(built.spec), assets: JSON.parse(assetsText) as ResolvedAssets, balance: built.balance, ...(built.human ? { human: built.human } : {}) };
  return { built, bundle };
}

export interface SetFolder {
  read: ReadRepo;
  list(dir: string): string[];
}

export function listSets(files: SetFolder): string[] {
  return files.list("variants").filter((name) => SET_ID.test(name) && files.read(`${setDir(name)}/set.json`) !== null);
}

export function setsNamed(names: string[] | "all", files: SetFolder): VariantSet[] {
  if (names === "all") return listSets(files).map((id) => loadSet(id, files.read)).filter((s) => !s.example);
  return [...new Set(names)].map((id) => loadSet(id, files.read));
}
