import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  // `base` is overridden on the command line for subpath hosting, e.g.
  //   vite build --base=/dataviz-engine/
  base: "./",
  resolve: {
    alias: { "@engine": r("./src") },
  },
  server: { host: "127.0.0.1", port: 5173 },
  build: {
    target: "es2022",
    outDir: "dist",
    assetsInlineLimit: 0, // keep the font a real file so the browser can cache it
  },
});
