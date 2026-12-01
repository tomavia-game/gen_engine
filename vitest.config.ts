import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/*/src/**/*.test.ts",
      "packages/*/test/**/*.test.ts",
      "apps/web/lib/**/*.test.ts",
      "apps/web/components/**/*.test.ts",
    ],
    // Generous: several suites build many worlds or play whole games, and CI runners and busy
    // developer machines can be several times slower than an idle one.
    testTimeout: 120_000,
    // Several suites spawn child processes (playtests, perf benches). Uncapped workers on top of
    // those have exhausted memory on a 15 GB machine, so keep the pool small.
    maxWorkers: 3,
    minWorkers: 1,
  },
});
