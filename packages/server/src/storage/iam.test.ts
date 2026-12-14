import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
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

/**
 * The same reading for actions: every AWS call the adapter can make must be an action both roles
 * are given, or be named here as one only an operator's script makes (with the deploy role). A new
 * command class in the adapter fails this test until it is mapped to its action, and then until the
 * template grants it or it is listed as operator-only with the one method that uses it.
 *
 * A limit of this test: it looks for each action's name in the text of the role, not in the
 * statement the action sits in, and it does not check that the statement's resources cover every
 * key the adapter writes. A role that names an action on the wrong resource passes here.
 */
describe("the functions' roles cover every action the storage adapter uses", () => {
  /** Command class -> the IAM actions it needs. */
  const ACTIONS: Record<string, string[]> = {
    GetCommand: ["dynamodb:GetItem"],
    PutCommand: ["dynamodb:PutItem"],
    UpdateCommand: ["dynamodb:UpdateItem"],
    QueryCommand: ["dynamodb:Query"],
    DeleteCommand: ["dynamodb:DeleteItem"],
    ScanCommand: ["dynamodb:Scan"],
    GetObjectCommand: ["s3:GetObject"],
    PutObjectCommand: ["s3:PutObject"],
    // A copy reads the source and writes the target.
    CopyObjectCommand: ["s3:GetObject", "s3:PutObject"],
  };
  /** Commands no function may need: the adapter method that uses each, and the only server files that may call it. */
  const OPERATOR_ONLY: Record<string, { method: string; callers: string[] }> = {
    ScanCommand: { method: "listDraftGames", callers: ["backfill.ts"] },
  };
  const commands = [...new Set([...adapter.matchAll(/new ([A-Za-z0-9]+Command)\(/g)].map((m) => m[1]!))];

  it("knows the action of every command the adapter sends", () => {
    expect(commands.length).toBeGreaterThan(5);
    for (const c of commands) expect(ACTIONS[c], `${c} is mapped to its IAM action in iam.test.ts`).toBeDefined();
  });

  for (const role of ["ApiRole", "WorkerRole"]) {
    it(`${role} is given every action a function can make`, () => {
      const text = resource(role);
      for (const c of commands) {
        if (OPERATOR_ONLY[c]) continue;
        for (const action of ACTIONS[c] ?? []) expect(text, `${role} allows ${action} (the adapter sends ${c})`).toContain(action);
      }
    });
  }

  it("an operator-only command is sent by one adapter method, which no route or job calls", () => {
    const src = fileURLToPath(new URL("..", import.meta.url));
    const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts") && !f.startsWith("storage"));
    for (const [command, { method, callers }] of Object.entries(OPERATOR_ONLY)) {
      // The command appears in that method only.
      const uses = [...adapter.matchAll(new RegExp(`new ${command}\\(`, "g"))];
      expect(uses.length, `${command} is sent from one place`).toBe(1);
      const before = adapter.slice(0, uses[0]!.index);
      const owner = [...before.matchAll(/\n {2}(?:async )?([a-zA-Z]+)\([^\n]*\{\n/g)].at(-1)?.[1];
      expect(owner, `${command} is sent by ${method}`).toBe(method);
      // And that method is called only from the operator's code.
      const calling = files.filter((f) => new RegExp(`\\.${method}\\(`).test(readFileSync(join(src, f), "utf8")));
      expect(calling.sort(), `${method} is called only from ${callers.join(", ")}`).toEqual(callers);
    }
  });
});
