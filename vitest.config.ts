import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    include: ["packages/**/test/**/*.test.ts"],
    globalSetup: ["packages/core/test/global-setup.ts"],
    setupFiles: ["packages/core/test/env.ts"],
    pool: "forks",
    poolOptions: { forks: { singleFork: true } },
    testTimeout: 30000,
    hookTimeout: 120000,
  },
});
