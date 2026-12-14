import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * The stack template against the storage adapter. A query on a table index needs the index in the
 * role's resources, not only the table: on 2026-12-14 the worker role had the table alone, so the
 * reference cards (which list the published games through the index) failed to load on every live
 * job with AccessDenied, and each game was built without references. Local storage has no roles,
 * so only this reading of the two files can catch it before a deploy.
 */
const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
const stack = read("../../../../infra/stack.yaml");
const adapter = read("./aws.ts");

/** The text of one resource of the template: from its name at two spaces to the next name at two spaces. */
function resource(name: string): string {
  const start = stack.indexOf(`\n  ${name}:\n`);
  expect(start, `${name} is in infra/stack.yaml`).toBeGreaterThan(-1);
  const rest = stack.slice(start + 1);
  const next = rest.slice(1).search(/\n {2}[A-Za-z]/);
  return next < 0 ? rest : rest.slice(0, next + 1);
}

describe("the functions' roles cover what the storage adapter asks of the table", () => {
  const indexes = [...new Set([...adapter.matchAll(/IndexName:\s*"([A-Za-z0-9_-]+)"/g)].map((m) => m[1]!))];

  it("finds the indexes the adapter queries", () => {
    expect(indexes).toContain("gsi1");
  });

  for (const role of ["ApiRole", "WorkerRole"]) {
    it(`${role} may query every index the adapter queries`, () => {
      const text = resource(role);
      expect(text).toContain("dynamodb:Query");
      for (const index of indexes) expect(text, `${role} lists index/${index}`).toContain(`\${Table.Arn}/index/${index}`);
    });
  }

  it("every index the adapter queries exists on the table", () => {
    const table = resource("Table");
    for (const index of indexes) expect(table).toContain(`IndexName: ${index}`);
  });
});
