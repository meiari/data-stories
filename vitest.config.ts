import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: { "@engine": r("./src") },
  },
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // Golden-image tests rasterize a 1080x1920 surface; give them room.
    testTimeout: 30_000,
  },
});
