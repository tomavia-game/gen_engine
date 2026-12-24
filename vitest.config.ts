import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: [
      "packages/*/src/**/*.test.ts",
      "packages/*/test/**/*.test.ts",
      "apps/web/lib/**/*.test.ts",
      "apps/web/components/**/*.test.ts",
    ],
    testTimeout: 120_000,
    maxWorkers: 3,
    minWorkers: 1,
  },
});
