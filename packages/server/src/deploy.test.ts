import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const repo = fileURLToPath(new URL("../../../", import.meta.url));
const FAKE_CODE = "local-fake-code";

const FAKE_AWS = `#!/usr/bin/env bash
echo "$*" >> "$FAKE_CALLS"
case "$1 $2" in
  "sts get-caller-identity") echo 123456789012 ;;
  "cloudformation package") while [ $# -gt 0 ]; do if [ "$1" = "--output-template-file" ]; then : > "$2"; fi; shift; done ;;
  "cloudformation deploy") [ -f "$FAKE_STACK" ] || echo '{"Stacks":[{"StackStatus":"CREATE_COMPLETE","Outputs":[]}]}' > "$FAKE_STACK" ;;
  "cloudformation describe-stacks")
    [ -f "$FAKE_STACK" ] || { echo "Stack does not exist" >&2; exit 254; }
    case " $* " in *" --query "*) echo fake-bucket ;; *) cat "$FAKE_STACK" ;; esac ;;
esac
exit 0
`;

type Stack = { StackStatus: string; Parameters?: { ParameterKey: string; ParameterValue: string }[] };
const DEPLOYED: Stack = { StackStatus: "UPDATE_COMPLETE", Parameters: [{ ParameterKey: "CreateAccessCode", ParameterValue: "****" }, { ParameterKey: "PipelineMode", ParameterValue: "real" }] };

function deploy(env: Record<string, string>, stack?: Stack) {
  const root = mkdtempSync(join(tmpdir(), "gen-deploy-"));
  mkdirSync(join(root, "infra"));
  mkdirSync(join(root, "bin"));
  copyFileSync(join(repo, "infra/deploy.sh"), join(root, "infra/deploy.sh"));
  for (const fn of ["api", "worker"]) {
    mkdirSync(join(root, "packages/server/dist/lambda", fn), { recursive: true });
    writeFileSync(join(root, "packages/server/dist/lambda", fn, "index.mjs"), "");
  }
  writeFileSync(join(root, "bin/aws"), FAKE_AWS);
  chmodSync(join(root, "bin/aws"), 0o755);
  const calls = join(root, "calls.log");
  const stackFile = join(root, "stack.json");
  if (stack) writeFileSync(stackFile, JSON.stringify({ Stacks: [{ ...stack, Outputs: [{ OutputKey: "BucketName", OutputValue: "fake-bucket" }] }] }));
  const run = spawnSync("bash", [join(root, "infra/deploy.sh")], {
    encoding: "utf8",
    env: { PATH: `${join(root, "bin")}:${process.env.PATH}`, HOME: root, ANTHROPIC_API_KEY: "fake-a", OPENAI_API_KEY: "fake-o", SKIP_BUILD: "1", FAKE_CALLS: calls, FAKE_STACK: stackFile, ...env },
  });
  const made = existsSync(calls) ? readFileSync(calls, "utf8").split("\n").filter(Boolean) : [];
  return { code: run.status, text: `${run.stdout}${run.stderr}`, deployed: made.find((c) => c.startsWith("cloudformation deploy")), made };
}

describe("the access code in a deploy", () => {
  it("passes the code it is given", () => {
    const r = deploy({ CREATE_ACCESS_CODE: FAKE_CODE, REQUIRE_ACCESS_CODE: "1" });
    expect(r.code, r.text).toBe(0);
    expect(r.deployed).toContain(`CreateAccessCode=${FAKE_CODE}`);
    expect(r.text).not.toContain(FAKE_CODE);
  });

  it("without one, leaves the code of a stack that exists alone", () => {
    const r = deploy({ REQUIRE_ACCESS_CODE: "1", GITHUB_ACTIONS: "true" }, DEPLOYED);
    expect(r.code, r.text).toBe(0);
    expect(r.deployed).toBeDefined();
    expect(r.deployed).not.toContain("CreateAccessCode");
    expect(r.text).toContain("::notice title=Access code::unchanged");
  });

  it("without one, stops a first deploy before anything is created", () => {
    for (const stack of [undefined, { StackStatus: "REVIEW_IN_PROGRESS", Parameters: DEPLOYED.Parameters }, { StackStatus: "UPDATE_COMPLETE", Parameters: [{ ParameterKey: "PipelineMode", ParameterValue: "real" }] }]) {
      const r = deploy({ REQUIRE_ACCESS_CODE: "1", GITHUB_ACTIONS: "true" }, stack);
      expect(r.code, r.text).toBe(1);
      expect(r.text).toContain("::error title=No access code::");
      expect(r.text).toContain("CREATE_ACCESS_CODE");
      expect(r.made.filter((c) => !c.startsWith("sts ") && !c.startsWith("cloudformation describe-stacks"))).toEqual([]);
    }
  });

  it("by hand, a first deploy without one goes ahead and says that anyone can create games", () => {
    const r = deploy({});
    expect(r.code, r.text).toBe(0);
    expect(r.deployed).not.toContain("CreateAccessCode");
    expect(r.text).toContain("Access code: none");
  });
});

describe("no workflow holds a value for a secret", () => {
  const dir = join(repo, ".github/workflows");
  const workflows = readdirSync(dir).filter((f) => f.endsWith(".yml"));

  it("a secret never falls back to text written in the file", () => {
    expect(workflows).toContain("deploy-aws.yml");
    for (const file of workflows) {
      const text = readFileSync(join(dir, file), "utf8");
      expect(text.match(/secrets\.[A-Z0-9_]+\s*\|\|\s*['"][^'"]+['"]/g) ?? [], file).toEqual([]);
    }
  });

  it("the deploy takes the access code from the secret alone and refuses a first deploy without it", () => {
    const text = readFileSync(join(dir, "deploy-aws.yml"), "utf8");
    expect(text).toContain("CREATE_ACCESS_CODE: ${{ secrets.CREATE_ACCESS_CODE }}\n");
    expect(text).toContain('REQUIRE_ACCESS_CODE: "1"');
  });
});
