/**
 * Aligning series of different frequencies to a single playhead.
 *
 * This is the honesty core of the whole engine. A chart that puts an annual
 * GDP figure, a monthly unemployment rate and a quarterly index on one time
 * axis and then shows "the value right now" has four ways to lie, and all four
 * of them look fine on screen:
 *
 *  1. Resampling — interpolating an annual series to monthly invents twelve
 *     figures nobody published. We never resample. Each observation is plotted
 *     at its own period's anchor and nowhere else.
 *  2. Pretending to a resolution the series does not have — showing an annual
 *     figure under the label 「2019年6月」. The readout always names the period
 *     the number actually covers: 「2019年」, 「2019年4-6月期」, 「2019年6月」.
 *  3. Interpolating across a gap — drawing a straight line through a decade
 *     with no data, which reads as a decade of steady change. Gaps longer than
 *     the series' own tolerance break the line instead.
 *  4. Carrying a stale value forward — showing the last observation from 1998
 *     as though it were the value in 2010. Past a staleness threshold the
 *     readout shows "—".
 *
 * Every one of those is last-observation-carried-forward done wrong. Done
 * right, LOCF is carried forward *within the series' own frequency* and
 * labelled with the period it came from.
 */
import type { Frequency } from "../core/dates.ts";
import { daysBetween, periodDays, periodEnd, periodLabelJa, periodStart, parseDate } from "../core/dates.ts";
import type { IndicatorSeries, Observation, SeriesHeader } from "./schemas.ts";
import { lerp } from "../core/units.ts";

/** An observation with its date resolved to milliseconds. */
export interface AlignedPoint {
  /** The plotted x position, i.e. the period anchor. */
  tMs: number;
  /** Start of the period this observation covers. */
  periodStartMs: number;
  /** Exclusive end of that period. */
  periodEndMs: number;
  periodLabel: string;
  y: number | null;
}

/** A run of consecutive points that may be joined by a line. */
export interface Segment {
  points: AlignedPoint[];
}

export interface AlignedSeries {
  header: SeriesHeader;
  points: AlignedPoint[];
  /** Contiguous runs — the line is broken between them, never interpolated. */
  segments: Segment[];
  coverageFromMs: number;
  coverageToMs: number;
  /** Extent of non-null values, for the row's own y-scale. */
  yMin: number;
  yMax: number;
  maxGapDays: number;
  staleAfterDays: number;
}

/** Where inside its period an observation is plotted. */
function anchorMs(startMs: number, endMs: number, anchor: "start" | "mid" | "end"): number {
  switch (anchor) {
    case "start":
      return startMs;
    case "end":
      // One day inside the period, so an "end" anchor never lands on the next
      // period's start and sorts after every other anchor in the same period.
      return endMs - 86_400_000;
    case "mid":
      return startMs + (endMs - startMs) / 2;
  }
}

export function alignSeries(series: IndicatorSeries): AlignedSeries {
  const h = series.header;
  const freq = h.frequency as Frequency;
  const nominal = periodDays(freq);

  // Defaults scale with the series' own frequency: an annual series with a
  // two-year hole is as broken as a monthly series with a two-month hole.
  const maxGapDays = h.maxGapDays ?? nominal * 2.5;
  const staleAfterDays = h.staleAfterDays ?? nominal * 2.5;

  const points: AlignedPoint[] = series.points
    .map((p: Observation) => {
      const raw = parseDate(p.x);
      const ps = periodStart(raw, freq);
      const pe = periodEnd(raw, freq);
      return {
        tMs: anchorMs(ps, pe, h.anchor),
        periodStartMs: ps,
        periodEndMs: pe,
        periodLabel: periodLabelJa(ps, freq),
        y: p.y,
      };
    })
    .sort((a, b) => a.tMs - b.tMs);

  // Break into segments at nulls and at gaps wider than the tolerance.
  const segments: Segment[] = [];
  let current: AlignedPoint[] = [];
  let prev: AlignedPoint | null = null;
  for (const p of points) {
    if (p.y === null) {
      if (current.length) segments.push({ points: current });
      current = [];
      prev = p;
      continue;
    }
    if (prev && prev.y !== null && daysBetween(prev.tMs, p.tMs) > maxGapDays) {
      if (current.length) segments.push({ points: current });
      current = [];
    }
    current.push(p);
    prev = p;
  }
  if (current.length) segments.push({ points: current });

  const values = points.filter((p) => p.y !== null).map((p) => p.y as number);
  const yMin = values.length ? Math.min(...values) : 0;
  const yMax = values.length ? Math.max(...values) : 1;

  return {
    header: h,
    points,
    segments,
    coverageFromMs: parseDate(h.coverage.from),
    coverageToMs: parseDate(h.coverage.to),
    yMin,
    yMax,
    maxGapDays,
    staleAfterDays,
  };
}

export type SampleStatus =
  /** The playhead is before the series begins. */
  | "uncovered"
  /** The latest observation is too old to present as current. */
  | "stale"
  /** An observation is present and current. */
  | "ok"
  /** Inside coverage, but the publisher recorded no value. */
  | "missing";

export interface Sample {
  status: SampleStatus;
  /** null unless status === "ok". */
  y: number | null;
  /** The period the value covers, or null when there is nothing to name. */
  periodLabel: string | null;
  /** The observation used, for hit-testing and marker placement. */
  point: AlignedPoint | null;
}

/**
 * The value to show for `series` when the playhead is at `atMs`.
 *
 * Last observation carried forward, within the series' own frequency, and
 * never past its staleness tolerance.
 */
export function sampleAt(series: AlignedSeries, atMs: number): Sample {
  if (atMs < series.coverageFromMs) {
    return { status: "uncovered", y: null, periodLabel: null, point: null };
  }

  // The most recent observation whose period has begun. An observation is not
  // "known" at the playhead until its own period starts, so a mid-anchored
  // annual figure is not revealed six months early.
  let latest: AlignedPoint | null = null;
  for (const p of series.points) {
    if (p.periodStartMs <= atMs) latest = p;
    else break;
  }

  if (!latest) return { status: "uncovered", y: null, periodLabel: null, point: null };

  if (latest.y === null) {
    return { status: "missing", y: null, periodLabel: latest.periodLabel, point: latest };
  }

  // Age is measured from the END of the observation's period: a 2019 annual
  // figure is not stale in March 2020 just because it is dated January 2019.
  const ageDays = daysBetween(latest.periodEndMs, atMs);
  if (atMs > latest.periodEndMs && ageDays > series.staleAfterDays) {
    return { status: "stale", y: null, periodLabel: latest.periodLabel, point: latest };
  }

  return { status: "ok", y: latest.y, periodLabel: latest.periodLabel, point: latest };
}

/**
 * The point a pointer at `atMs` is nearest, for hover inspection.
 *
 * Unlike `sampleAt` this may return an observation slightly in the future —
 * a viewer pointing between two marks means the closer one, not the earlier
 * one. Returns null outside coverage or beyond `maxDistanceMs`.
 */
export function nearestPoint(series: AlignedSeries, atMs: number, maxDistanceMs: number): AlignedPoint | null {
  let best: AlignedPoint | null = null;
  let bestD = Infinity;
  for (const p of series.points) {
    if (p.y === null) continue;
    const d = Math.abs(p.tMs - atMs);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best && bestD <= maxDistanceMs ? best : null;
}

/**
 * The visible portion of a segment when the playhead is at `atMs`, with the
 * final edge interpolated to the exact playhead position.
 *
 * This interpolation is drawing, not data: it makes the line grow smoothly
 * rather than jumping a whole period at a time. It never produces a value the
 * readout reports — `sampleAt` is the only thing that does that, and it never
 * interpolates.
 */
export function revealSegment(seg: Segment, atMs: number): AlignedPoint[] | null {
  const pts = seg.points;
  if (pts.length === 0) return null;
  if (atMs < pts[0]!.tMs) return null;

  const out: AlignedPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]!;
    if (p.tMs <= atMs) {
      out.push(p);
      continue;
    }
    const prev = pts[i - 1];
    if (prev && prev.y !== null && p.y !== null) {
      const t = (atMs - prev.tMs) / (p.tMs - prev.tMs);
      out.push({
        tMs: atMs,
        periodStartMs: p.periodStartMs,
        periodEndMs: p.periodEndMs,
        periodLabel: p.periodLabel,
        y: lerp(prev.y, p.y, t),
      });
    }
    break;
  }
  return out.length ? out : null;
}

/** Ranges inside [fromMs,toMs] that lie outside the series' coverage. */
export function uncoveredRanges(
  series: AlignedSeries,
  fromMs: number,
  toMs: number,
): Array<{ fromMs: number; toMs: number }> {
  const out: Array<{ fromMs: number; toMs: number }> = [];
  if (series.coverageFromMs > fromMs) out.push({ fromMs, toMs: Math.min(series.coverageFromMs, toMs) });
  if (series.coverageToMs < toMs) out.push({ fromMs: Math.max(series.coverageToMs, fromMs), toMs });
  return out.filter((r) => r.toMs > r.fromMs);
}

/** Interior gaps — inside coverage but with no data. Hatched like the edges. */
export function gapRanges(series: AlignedSeries): Array<{ fromMs: number; toMs: number }> {
  const out: Array<{ fromMs: number; toMs: number }> = [];
  for (let i = 1; i < series.segments.length; i++) {
    const prev = series.segments[i - 1]!.points;
    const next = series.segments[i]!.points;
    const a = prev[prev.length - 1];
    const b = next[0];
    if (a && b && b.tMs > a.tMs) out.push({ fromMs: a.tMs, toMs: b.tMs });
  }
  return out;
}
