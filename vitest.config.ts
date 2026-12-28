import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    unstubGlobals: true,
    restoreMocks: true,
    coverage: {
      include: ["src/**"],
      reporter: ["text", "html"],
      reportsDirectory: "reports/coverage",
    },
  },
});
