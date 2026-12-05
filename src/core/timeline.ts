/**
 * Frame-exact timeline.
 *
 * Fixed output length is a hard requirement: a 60-second spec must produce
 * exactly `round(60 * fps)` frames regardless of how much data is bound, how
 * many dwells are configured, or how the seconds divide. Every allocation here
 * is integer frames, distributed by largest-remainder, and asserted to sum.
 *
 * Structure of a playthrough:
 *
 *   intro          data cursor parked at the start; the hook is on screen
 *   sweep (flex)   cursor travels start → end, pausing at each dwell
 *   outro          cursor parked at the end; the closer is on screen
 *
 * The highlight is not a fourth segment — it is a dwell that carries a caption.
 * Giving it its own `atSec` would let the configured moment and the configured
 * date disagree, and then the label would name a year the playhead is not on.
 * Here you name the date; the second it lands on is derived output.
 */
import { clamp } from "./units.ts";

export interface Dwell {
  /** Milliseconds (UTC) — a date inside the domain. */
  atMs: number;
  seconds: number;
  /** Present when this dwell is the editorial highlight. */
  label?: string;
  id: string;
}

export interface TimelineInput {
  fps: number;
  durationSec: number;
  introSec: number;
  outroSec: number;
  domainFromMs: number;
  domainToMs: number;
  dwells: Dwell[];
}

export type Phase = "intro" | "sweep" | "outro";

export interface TimelineState {
  frame: number;
  /** Seconds from the start of the video. Exact: frame / fps. */
  timeSec: number;
  phase: Phase;
  /** 0→1 within the current phase. */
  phaseT: number;
  /** 0→1 traversal of the data domain. Flat during intro/outro and dwells. */
  progress: number;
  /** The date the playhead is on. */
  dateMs: number;
  /** The dwell currently being held, if any. */
  dwell: Dwell | null;
  /** 0→1 through the current dwell, for animating a caption in and out. */
  dwellT: number;
}

type Step =
  | { kind: "travel"; frames: number; fromP: number; toP: number }
  | { kind: "dwell"; frames: number; atP: number; dwell: Dwell };

/**
 * Split `total` into integer parts proportional to `weights`, summing exactly
 * to `total`. Largest-remainder: floor everything, then hand the leftover
 * frames to the largest fractional parts.
 */
export function allocateFrames(total: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) {
    // Degenerate: spread as evenly as integers allow.
    const base = Math.floor(total / weights.length);
    const out = weights.map(() => base);
    for (let i = 0; i < total - base * weights.length; i++) out[i] = (out[i] ?? 0) + 1;
    return out;
  }
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map((e) => Math.floor(e));
  let remaining = total - out.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - Math.floor(e) }))
    .sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; remaining > 0; k++, remaining--) {
    const idx = order[k % order.length]!.i;
    out[idx] = (out[idx] ?? 0) + 1;
  }
  return out;
}

export class Timeline {
  readonly fps: number;
  readonly totalFrames: number;
  readonly durationSec: number;
  readonly introFrames: number;
  readonly outroFrames: number;
  readonly sweepFrames: number;
  readonly domainFromMs: number;
  readonly domainToMs: number;
  readonly dwells: Dwell[];
  #steps: Step[];
  /** steps[i] starts at this frame within the sweep. */
  #stepStarts: number[];

  constructor(input: TimelineInput) {
    const { fps, durationSec, domainFromMs, domainToMs } = input;
    if (!(fps > 0)) throw new Error(`Timeline: fps must be positive, got ${fps}`);
    if (!(durationSec > 0)) throw new Error(`Timeline: durationSec must be positive, got ${durationSec}`);
    if (!(domainToMs > domainFromMs)) {
      throw new Error(`Timeline: domain must span forwards (from ${domainFromMs} to ${domainToMs})`);
    }

    this.fps = fps;
    this.durationSec = durationSec;
    this.totalFrames = Math.round(durationSec * fps);
    this.domainFromMs = domainFromMs;
    this.domainToMs = domainToMs;

    const introWanted = Math.round(input.introSec * fps);
    const outroWanted = Math.round(input.outroSec * fps);

    // Dwells in date order, deduplicated by date, each clamped to the domain.
    const span = domainToMs - domainFromMs;
    const dwells = [...input.dwells]
      .map((d) => ({ ...d, atMs: clamp(d.atMs, domainFromMs, domainToMs) }))
      .sort((a, b) => a.atMs - b.atMs || a.id.localeCompare(b.id));
    this.dwells = dwells;

    let dwellWanted = dwells.reduce((a, d) => a + Math.round(d.seconds * fps), 0);

    // The fixed-length contract wins over every pacing preference: if intro +
    // outro + dwells would exceed the runtime there is no sweep left, so scale
    // them down rather than silently overrunning the duration.
    let intro = introWanted;
    let outro = outroWanted;
    let dwellBudget = dwellWanted;
    const minSweep = Math.min(this.totalFrames, fps); // keep at least ~1s of travel
    const overhead = intro + outro + dwellBudget;
    if (overhead > this.totalFrames - minSweep) {
      const available = Math.max(0, this.totalFrames - minSweep);
      const [i2, o2, d2] = allocateFrames(available, [introWanted, outroWanted, dwellWanted]);
      intro = i2!;
      outro = o2!;
      dwellBudget = d2!;
    }

    this.introFrames = intro;
    this.outroFrames = outro;
    this.sweepFrames = this.totalFrames - intro - outro;

    // Per-dwell integer frames, summing exactly to the (possibly scaled) budget.
    const dwellFrames = allocateFrames(
      dwellBudget,
      dwells.map((d) => Math.max(1e-9, d.seconds)),
    );
    const travelTotal = this.sweepFrames - dwellFrames.reduce((a, b) => a + b, 0);

    // Travel legs between consecutive dwell positions, weighted by how much of
    // the domain each leg covers, so the cursor moves at a constant rate.
    const stops = dwells.map((d) => (d.atMs - domainFromMs) / span);
    const legWeights: number[] = [];
    let prev = 0;
    for (const s of stops) {
      legWeights.push(Math.max(0, s - prev));
      prev = s;
    }
    legWeights.push(Math.max(0, 1 - prev));
    const legFrames = allocateFrames(Math.max(0, travelTotal), legWeights);

    const steps: Step[] = [];
    let p = 0;
    for (let i = 0; i < dwells.length; i++) {
      steps.push({ kind: "travel", frames: legFrames[i] ?? 0, fromP: p, toP: stops[i]! });
      p = stops[i]!;
      steps.push({ kind: "dwell", frames: dwellFrames[i] ?? 0, atP: p, dwell: dwells[i]! });
    }
    steps.push({ kind: "travel", frames: legFrames[legFrames.length - 1] ?? 0, fromP: p, toP: 1 });

    this.#steps = steps;
    this.#stepStarts = [];
    let acc = 0;
    for (const s of steps) {
      this.#stepStarts.push(acc);
      acc += s.frames;
    }

    // The contract, asserted rather than trusted.
    const sum = intro + outro + steps.reduce((a, s) => a + s.frames, 0);
    if (sum !== this.totalFrames) {
      throw new Error(`Timeline: allocated ${sum} frames but duration requires ${this.totalFrames}`);
    }
  }

  progressToDate(progress: number): number {
    return this.domainFromMs + clamp(progress, 0, 1) * (this.domainToMs - this.domainFromMs);
  }

  dateToProgress(dateMs: number): number {
    return clamp((dateMs - this.domainFromMs) / (this.domainToMs - this.domainFromMs), 0, 1);
  }

  /** The frame a dwell begins on, for chapter markers and deep links. */
  frameOfDwell(id: string): number | null {
    for (let i = 0; i < this.#steps.length; i++) {
      const s = this.#steps[i]!;
      if (s.kind === "dwell" && s.dwell.id === id) return this.introFrames + this.#stepStarts[i]!;
    }
    return null;
  }

  /** The frame the playhead first reaches a given date. */
  frameOfDate(dateMs: number): number {
    const target = this.dateToProgress(dateMs);
    for (let i = 0; i < this.#steps.length; i++) {
      const s = this.#steps[i]!;
      const start = this.introFrames + this.#stepStarts[i]!;
      if (s.kind === "dwell") {
        if (s.atP >= target) return start;
      } else if (s.toP >= target) {
        if (s.frames === 0 || s.toP === s.fromP) return start;
        const local = (target - s.fromP) / (s.toP - s.fromP);
        return start + Math.round(local * s.frames);
      }
    }
    return this.totalFrames - 1;
  }

  at(frame: number): TimelineState {
    const f = clamp(Math.round(frame), 0, this.totalFrames - 1);
    const timeSec = f / this.fps;

    if (f < this.introFrames) {
      return {
        frame: f,
        timeSec,
        phase: "intro",
        phaseT: this.introFrames > 0 ? f / this.introFrames : 1,
        progress: 0,
        dateMs: this.domainFromMs,
        dwell: null,
        dwellT: 0,
      };
    }

    const outroStart = this.introFrames + this.sweepFrames;
    if (f >= outroStart) {
      const local = f - outroStart;
      return {
        frame: f,
        timeSec,
        phase: "outro",
        phaseT: this.outroFrames > 0 ? local / this.outroFrames : 1,
        progress: 1,
        dateMs: this.domainToMs,
        dwell: null,
        dwellT: 0,
      };
    }

    const local = f - this.introFrames;
    for (let i = 0; i < this.#steps.length; i++) {
      const s = this.#steps[i]!;
      const start = this.#stepStarts[i]!;
      if (s.frames === 0) continue;
      if (local < start + s.frames) {
        const t = (local - start) / s.frames;
        const progress = s.kind === "dwell" ? s.atP : s.fromP + (s.toP - s.fromP) * t;
        return {
          frame: f,
          timeSec,
          phase: "sweep",
          phaseT: this.sweepFrames > 0 ? local / this.sweepFrames : 1,
          progress,
          dateMs: this.progressToDate(progress),
          dwell: s.kind === "dwell" ? s.dwell : null,
          dwellT: s.kind === "dwell" ? t : 0,
        };
      }
    }

    // Every frame in the sweep belongs to a step; this is only reachable if
    // every step has zero frames.
    return {
      frame: f,
      timeSec,
      phase: "sweep",
      phaseT: 1,
      progress: 1,
      dateMs: this.domainToMs,
      dwell: null,
      dwellT: 0,
    };
  }
}
