import { defineConfig } from "vitest/config";
import path from "node:path";
import { config } from "dotenv";

const env = config({ path: ".env.local" }).parsed ?? {};

export default defineConfig({
  // Same "@/..." alias as tsconfig.json, so route handlers can be imported in tests.
  resolve: { alias: { "@": path.resolve(__dirname) } },
  // tsconfig.json keeps JSX for Next.js ("preserve"); tests that render components need it compiled.
  oxc: { jsx: { runtime: "automatic" } },
  test: {
    globals:     true,
    environment: "node",
    reporters:   ["verbose"],
    testTimeout: 30_000,
    include:     ["tests/**/*.test.ts"],
    exclude:     ["tests/07-seed-data.ts", "tests/setup.ts"],
    sequence:    { concurrent: false },
    env: {
      FREELANCER_PASSWORD: env.FREELANCER_PASSWORD ?? "",
      CLIENT_PASSWORD:     env.CLIENT_PASSWORD ?? "",
    },
  },
});
