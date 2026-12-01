import type { JsonSchema } from "../schema/builder";

/** Parse model text as JSON, tolerating code fences and leading prose. */
export function parseJsonText(text: string): unknown {
  const t = text.trim();
  try {
    return JSON.parse(t);
  } catch {
    const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(t);
    if (fenced) {
      try {
        return JSON.parse(fenced[1]!);
      } catch {
        /* fall through */
      }
    }
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1));
    throw new Error("model reply is not JSON");
  }
}

/** Appended to the user turn when a provider rejected the strict schema. */
export function instructedJsonSuffix(schema: JsonSchema): string {
  return [
    "",
    "Reply with a single JSON object and nothing else (no prose, no code fences).",
    "It must match this JSON Schema exactly: every property is required, no extra properties, enum values verbatim.",
    JSON.stringify(schema),
  ].join("\n");
}

export function looksLikeSchemaRejection(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  const msg = String((err as Error)?.message ?? "");
  return status === 400 && /schema|json_schema|output_config|format|grammar|too (many|complex)|unsupported/i.test(msg);
}
