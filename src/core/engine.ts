/**
 * The engine: the single entry point into the portable core.
 *
 * `renderFrame(ctx, frame)` is a pure function of (spec, data, env, visible
 * series, frame). Nothing it draws may depend on which frames were drawn
 * before it. That is what lets a viewer drag the scrubber backwards and see
 * exactly the picture a frame export would produce for that timestamp, and it
 * is the property tests/stories.test.ts exists to defend.
 */
import type { z } from "zod";
import type { VideoSpec, ResolvedSpec } from "./spec.ts";
import { resolveSpec } from "./spec.ts";
import type { Theme } from "./theme.ts";
import type { TimelineState, Dwell } from "./timeline.ts";
import { Timeline } from "./timeline.ts";
import { LayerCache, type MakeLayerSurface } from "./layers.ts";

export type FontRole = "sans" | "sansBold" | "num";

/**
 * What the host provides. Everything here is something the core cannot build
 * for itself without importing a DOM or a Node API.
 */
export interface HostEnv {
  mode: "interactive" | "export";
  /** "reduced" suppresses decorative motion; data motion still plays. */
  motion: "full" | "reduced";
  /** The host has already registered these faces; the core asks by role. */
  fontAlias(role: FontRole): string;
  makeLayerSurface: MakeLayerSurface;
  /** Backing-store pixels per virtual pixel. */
  logicalScale: number;
}

export interface ReadoutRow {
  seriesId: string;
  label: string;
  unit: string;
  /** Formatted value, or "—" when there is nothing honest to show. */
  valueText: string;
  /** The period the value actually covers, e.g. 「2019年4-6月期」. */
  periodLabel: string;
  /** No observation at or before the playhead — before the series begins. */
  uncovered: boolean;
  /** The latest observation is too old to present as current. */
  stale: boolean;
  color: string;
}

export interface Readout {
  dateLabel: string;
  eraLabel: string | null;
  rows: ReadoutRow[];
}

export interface Inspection {
  seriesId: string;
  seriesLabel: string;
  valueText: string;
  unit: string;
  periodLabel: string;
  color: string;
  /** Anchor point in virtual (design-space) coordinates. */
  x: number;
  y: number;
  eraLabel: string | null;
}

export interface Chapter {
  id: string;
  label: string;
  frame: number;
  kind: "era" | "dwell";
}

export interface SeriesInfo {
  id: string;
  label: string;
  unit: string;
  color: string;
}

export interface DrawArgs<O, D> {
  ctx: CanvasRenderingContext2D;
  state: TimelineState;
  spec: VideoSpec;
  options: O;
  data: D;
  theme: Theme;
  env: HostEnv;
  layers: LayerCache;
  /** Virtual design-space size. */
  w: number;
  h: number;
  visible: ReadonlySet<string>;
  extras: ReadonlySet<string>;
}

export interface InspectArgs<O, D> extends Omit<DrawArgs<O, D>, "ctx" | "layers"> {
  x: number;
  y: number;
}

/**
 * A "型" — a reusable archetype. Projects pick one and supply options; they
 * never contain drawing code of their own.
 */
export interface Template<O, D, DS = unknown> {
  name: string;
  optionsSchema: z.ZodType<O>;
  /** Turn a raw dataset plus options into whatever this template draws from. */
  bind(dataset: DS, options: O, spec: VideoSpec): D;
  /** Domain, pacing and dwells, derived from the bound data. */
  timeline(data: D, options: O, spec: VideoSpec): { domainFromMs: number; domainToMs: number; dwells: Dwell[] };
  series(data: D, options: O, theme: Theme): SeriesInfo[];
  draw(args: DrawArgs<O, D>): void;
  inspect(args: InspectArgs<O, D>): Inspection | null;
  readoutAt(args: Omit<DrawArgs<O, D>, "ctx" | "layers">): Readout;
  /** Scrubber chapter marks, in frame order. */
  chapters(data: D, options: O, timeline: Timeline): Chapter[];
}

export interface Engine {
  readonly fps: number;
  readonly totalFrames: number;
  readonly durationSec: number;
  readonly width: number;
  readonly height: number;
  readonly timeline: Timeline;
  readonly theme: Theme;
  readonly spec: VideoSpec;
  readonly chapters: readonly Chapter[];
  readonly allSeries: readonly SeriesInfo[];

  renderFrame(ctx: CanvasRenderingContext2D, frame: number): void;
  inspect(x: number, y: number, frame: number): Inspection | null;
  readoutAt(frame: number): Readout;

  getVisibleSeries(): string[];
  /** Part of spec state, not view state: an export of a toggled view matches. */
  setVisibleSeries(ids: Iterable<string>): void;

  frameOfDate(dateMs: number): number;
  /** Drop cached layers — call on resize or theme change. */
  invalidate(): void;
}

export function createEngine<O, D, DS>(args: {
  spec: VideoSpec;
  dataset: DS;
  template: Template<O, D, DS>;
  env: HostEnv;
  visibleSeries?: Iterable<string>;
}): Engine {
  const { spec, dataset, template, env } = args;

  const resolved: ResolvedSpec<O> = resolveSpec(spec, template.optionsSchema);
  const options = resolved.options;
  const data = template.bind(dataset, options, spec);

  const { domainFromMs, domainToMs, dwells } = template.timeline(data, options, spec);
  const timeline = new Timeline({
    fps: spec.design.fps,
    durationSec: spec.durationSec,
    introSec: spec.pacing.introSec,
    outroSec: spec.pacing.outroSec,
    domainFromMs,
    domainToMs,
    dwells,
  });

  const allSeries = template.series(data, options, spec.theme);
  const extras = new Set<string>(
    // Extras only exist in the interactive host; an export ignores them
    // entirely, which is what keeps the two pictures the same.
    env.mode === "interactive" ? spec.interactiveExtras : [],
  );

  let visible = new Set<string>(args.visibleSeries ?? allSeries.map((s) => s.id));
  const layers = new LayerCache(env.makeLayerSurface);

  const base = (state: TimelineState) => ({
    state,
    spec,
    options,
    data,
    theme: spec.theme,
    env,
    w: spec.design.w,
    h: spec.design.h,
    visible,
    extras,
  });

  return {
    fps: spec.design.fps,
    totalFrames: timeline.totalFrames,
    durationSec: spec.durationSec,
    width: spec.design.w,
    height: spec.design.h,
    timeline,
    theme: spec.theme,
    spec,
    chapters: template.chapters(data, options, timeline),
    allSeries,

    renderFrame(ctx, frame) {
      template.draw({ ...base(timeline.at(frame)), ctx, layers });
    },

    inspect(x, y, frame) {
      return template.inspect({ ...base(timeline.at(frame)), x, y });
    },

    readoutAt(frame) {
      return template.readoutAt(base(timeline.at(frame)));
    },

    getVisibleSeries() {
      return allSeries.filter((s) => visible.has(s.id)).map((s) => s.id);
    },

    setVisibleSeries(ids) {
      visible = new Set(ids);
      // Cached layers were keyed against the old visibility.
      layers.clear();
    },

    frameOfDate(dateMs) {
      return timeline.frameOfDate(dateMs);
    },

    invalidate() {
      layers.clear();
    },
  };
}
