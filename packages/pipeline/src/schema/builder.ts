/**
 * A tiny builder for authoring schemas that satisfy both providers' strict
 * structured-output modes: every property required, additionalProperties
 * false, no recursion, no unions, no numeric or length constraints. Sentinels
 * ("", 0, []) stand in for "not set"; compile() validates and clamps in code.
 *
 * Each builder carries its TypeScript type, so authoring types are inferred
 * from the same definition that is sent to the model.
 */

export type JsonSchema = {
  type: "object" | "array" | "string" | "integer" | "number" | "boolean";
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  additionalProperties?: false;
  items?: JsonSchema;
  enum?: string[];
};

export interface Sch<T> {
  json: JsonSchema;
  /** Phantom field carrying the inferred type. */
  readonly __t?: T;
}

export type Infer<S> = S extends Sch<infer T> ? T : never;

const d = (j: JsonSchema, description?: string): JsonSchema => (description ? { ...j, description } : j);

export const S = {
  str: (description?: string): Sch<string> => ({ json: d({ type: "string" }, description) }),
  int: (description?: string): Sch<number> => ({ json: d({ type: "integer" }, description) }),
  num: (description?: string): Sch<number> => ({ json: d({ type: "number" }, description) }),
  bool: (description?: string): Sch<boolean> => ({ json: d({ type: "boolean" }, description) }),
  /** String enum. Values are typed as string because vocab tables are filtered per view at runtime. */
  en: <E extends string>(values: readonly E[], description?: string): Sch<E> => ({
    json: d({ type: "string", enum: [...new Set(values)] }, description),
  }),
  arr: <T>(item: Sch<T>, description?: string): Sch<T[]> => ({ json: d({ type: "array", items: item.json }, description) }),
  obj: <P extends Record<string, Sch<unknown>>>(props: P, description?: string): Sch<{ [K in keyof P]: Infer<P[K]> }> => ({
    json: d(
      {
        type: "object",
        properties: Object.fromEntries(Object.entries(props).map(([k, v]) => [k, v.json])),
        required: Object.keys(props),
        additionalProperties: false,
      },
      description,
    ),
  }),
};

/** A schema with only some top-level properties of an object schema (for section repairs). */
export function pick(schema: JsonSchema, keys: string[]): JsonSchema {
  const props = schema.properties ?? {};
  const kept = keys.filter((k) => k in props);
  return {
    type: "object",
    properties: Object.fromEntries(kept.map((k) => [k, props[k]!])),
    required: kept,
    additionalProperties: false,
  };
}

export function join(a: JsonSchema, b: JsonSchema): JsonSchema {
  return { type: "object", properties: { ...a.properties, ...b.properties }, required: [...(a.required ?? []), ...(b.required ?? [])], additionalProperties: false };
}

/**
 * Light structural validation used for the instructed-JSON fallback (where the
 * provider does not enforce the schema). Returns human-readable problems; an
 * empty list means the value has the right shape. Enum mismatches are
 * reported but compile() also tolerates them.
 */
export function validate(value: unknown, schema: JsonSchema, path = "$", out: string[] = [], limit = 20): string[] {
  if (out.length >= limit) return out;
  switch (schema.type) {
    case "object": {
      if (!value || typeof value !== "object" || Array.isArray(value)) {
        out.push(`${path}: expected object`);
        return out;
      }
      const v = value as Record<string, unknown>;
      for (const k of schema.required ?? []) {
        if (!(k in v)) out.push(`${path}.${k}: missing`);
        else validate(v[k], schema.properties![k]!, `${path}.${k}`, out, limit);
      }
      return out;
    }
    case "array":
      if (!Array.isArray(value)) out.push(`${path}: expected array`);
      else value.forEach((x, i) => validate(x, schema.items!, `${path}[${i}]`, out, limit));
      return out;
    case "string":
      if (typeof value !== "string") out.push(`${path}: expected string`);
      else if (schema.enum && !schema.enum.includes(value)) out.push(`${path}: "${value}" is not one of ${schema.enum.slice(0, 12).join(", ")}`);
      return out;
    case "integer":
    case "number":
      if (typeof value !== "number" || !Number.isFinite(value)) out.push(`${path}: expected number`);
      return out;
    case "boolean":
      if (typeof value !== "boolean") out.push(`${path}: expected boolean`);
      return out;
  }
}

/**
 * The same schema with every enum of at least `minSize` values turned into a
 * plain string that lists the allowed values in its description. Shrinks the
 * grammar a provider compiles for strict decoding while keeping the structure
 * strict; compile() validates the values anyway.
 */
export function loosen(schema: JsonSchema, minSize: number): JsonSchema {
  if (schema.enum && schema.enum.length >= minSize) {
    const { enum: values, ...rest } = schema;
    return { ...rest, description: `${schema.description ? `${schema.description} ` : ""}One of: ${values.join(", ")}.` };
  }
  if (schema.type === "object") {
    return { ...schema, properties: Object.fromEntries(Object.entries(schema.properties ?? {}).map(([k, v]) => [k, loosen(v, minSize)])) };
  }
  if (schema.type === "array") return { ...schema, items: loosen(schema.items!, minSize) };
  return schema;
}

/** Count of distinct property paths, a rough size measure for provider schema limits. */
export function schemaSize(schema: JsonSchema): number {
  if (schema.type === "object") return 1 + Object.values(schema.properties ?? {}).reduce((n, s) => n + schemaSize(s), 0);
  if (schema.type === "array") return 1 + schemaSize(schema.items!);
  return 1;
}

/**
 * Generate an arbitrary value that conforms to the schema. Used by property
 * tests: compile() must turn any in-schema authoring output into a valid spec.
 * `strings` supplies the pool free strings are drawn from, so references can
 * collide with real ids, near-miss them, or be junk.
 */
export function arbitrary(schema: JsonSchema, rand: () => number, strings: string[], depth = 0): unknown {
  const pickOne = <T>(xs: readonly T[]): T => xs[Math.floor(rand() * xs.length)]!;
  switch (schema.type) {
    case "object":
      return Object.fromEntries(Object.entries(schema.properties ?? {}).map(([k, s]) => [k, arbitrary(s, rand, strings, depth + 1)]));
    case "array": {
      const n = Math.floor(rand() * (depth < 2 ? 7 : depth < 4 ? 4 : 3));
      return Array.from({ length: n }, () => arbitrary(schema.items!, rand, strings, depth + 1));
    }
    case "string":
      if (schema.enum) return pickOne(schema.enum);
      return rand() < 0.1 ? "" : rand() < 0.05 ? "x".repeat(Math.floor(rand() * 600)) : pickOne(strings);
    case "integer":
      return Math.floor(rand() * 30) - 8;
    case "number":
      return Math.round((rand() * 300 - 50) * 100) / 100;
    case "boolean":
      return rand() < 0.5;
  }
}
