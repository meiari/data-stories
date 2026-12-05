/**
 * The portable core must run unchanged in a browser and in Node/Skia.
 *
 * This is the single test the whole two-host architecture rests on. Every
 * other guarantee — that scrubbing to a timestamp shows the same picture an
 * exported frame would, that golden tests mean anything, that phase 2 can add
 * a video encoder without touching a primitive — follows from the core having
 * no host-specific dependency. Without this test the constraint decays within
 * a week, because violating it is always locally convenient.
 */
import { describe, it, expect } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, extname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));

/** Directories that must stay portable. */
const CORE_DIRS = ["src/core", "src/data", "src/primitives", "src/templates", "src/themes"];

/** Imports that tie code to one host. */
const BANNED_IMPORTS = [
  /from\s+["']node:/,
  /from\s+["']@napi-rs\//,
  /from\s+["'](fs|path|url|os|child_process|crypto|http|net|stream|buffer)["']/,
  /from\s+["']@playwright\//,
  /\brequire\s*\(/,
];

/**
 * Tokens that are either host-specific or non-deterministic. Determinism is
 * not a nicety here: an interactive scrubber renders frames out of order, so
 * anything that depends on wall-clock time or unseeded randomness produces a
 * different picture depending on how the viewer got to that frame.
 */
const BANNED_TOKENS: Array<[RegExp, string]> = [
  [/\bdocument\s*\./, "DOM access — the Node host has no document"],
  [/\bwindow\s*\./, "DOM access — the Node host has no window"],
  [/\bnavigator\s*\./, "DOM access — the Node host has no navigator"],
  [/\blocalStorage\b/, "DOM access — the Node host has no localStorage"],
  [/\bprocess\s*\.\s*(env|cwd|argv|platform)/, "Node access — the browser has no process"],
  [/\bfetch\s*\(/, "hosts load data; the core receives it already bound"],
  [/\bDate\s*\.\s*now\s*\(/, "non-deterministic — frame N must not depend on when it was drawn"],
  [/\bnew\s+Date\s*\(\s*\)/, "non-deterministic — frame N must not depend on when it was drawn"],
  [/\bperformance\s*\.\s*now\s*\(/, "non-deterministic — frame N must not depend on when it was drawn"],
  [/\bMath\s*\.\s*random\s*\(/, "non-deterministic — use the seeded PRNG in core/rng.ts"],
  [/\brequestAnimationFrame\b/, "the host owns the clock, not the core"],
];

/**
 * Canvas2D API that the two hosts disagree about. Sourced from
 * docs/canvas-api-surface.md, which `npm run probe` regenerates by measuring
 * both hosts — not from assumptions about what Skia supports.
 */
const BANNED_CANVAS_API: Array<[RegExp, string]> = [
  [/\bnew\s+Path2D\b/, "Path2D is not on globalThis in @napi-rs/canvas; use ctx.beginPath()"],
  [/\bemHeightAscent\b/, "Skia only; undefined in Blink. Use fontBoundingBoxAscent"],
  [/\bemHeightDescent\b/, "Skia only; undefined in Blink. Use fontBoundingBoxDescent"],
  [
    /\balphabeticBaseline\b/,
    "present in both hosts but with different origins (Skia 35.195 vs Blink 0.000 for identical text)",
  ],
];

function* walk(dir: string): Generator<string> {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (extname(p) === ".ts") yield p;
  }
}

function coreFiles(): string[] {
  return CORE_DIRS.flatMap((d) => [...walk(join(ROOT, d))]);
}

/** Strip comments so a rule explaining a ban doesn't trip that ban. */
function stripComments(src: string): string {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

describe("portable core boundary", () => {
  const files = coreFiles();

  it("finds core files to check", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it.each(files.map((f) => relative(ROOT, f)))("%s imports nothing host-specific", (rel) => {
    const src = stripComments(readFileSync(join(ROOT, rel), "utf8"));
    for (const re of BANNED_IMPORTS) {
      expect(src, `${rel} matches banned import ${re}`).not.toMatch(re);
    }
  });

  it.each(files.map((f) => relative(ROOT, f)))("%s stays deterministic and host-neutral", (rel) => {
    const src = stripComments(readFileSync(join(ROOT, rel), "utf8"));
    for (const [re, why] of BANNED_TOKENS) {
      expect(src, `${rel}: ${why}`).not.toMatch(re);
    }
  });

  it.each(files.map((f) => relative(ROOT, f)))("%s uses only Canvas2D API both hosts agree on", (rel) => {
    const src = stripComments(readFileSync(join(ROOT, rel), "utf8"));
    for (const [re, why] of BANNED_CANVAS_API) {
      expect(src, `${rel}: ${why}`).not.toMatch(re);
    }
  });
});
