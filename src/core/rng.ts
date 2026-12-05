/**
 * Seeded PRNG.
 *
 * `Math.random()` is banned in the core (enforced by tests/boundary.test.ts).
 * An interactive player renders frames out of order — scrub backwards and
 * frame 400 is drawn after frame 900 — so any randomness has to be a pure
 * function of the frame, not of call order. Seed per frame, never per session.
 */

/** mulberry32 — small, fast, good enough for jitter and placement. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Stable 32-bit hash, for deriving a seed from a string key. */
export function hashString(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * A generator whose output depends only on (key, frame) — the shape any
 * frame-varying randomness in a primitive must take.
 */
export function frameRng(key: string, frame: number): () => number {
  return makeRng((hashString(key) ^ Math.imul(frame + 1, 0x9e3779b1)) >>> 0);
}
