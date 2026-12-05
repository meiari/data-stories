/**
 * Theme tokens.
 *
 * Colors only (plus a few stroke weights). Type sizes and spacing belong to a
 * template's layout, because they depend on how many rows are on screen.
 *
 * Font *families* are deliberately absent: the host registers a face under an
 * alias and the core asks for it by role via `HostEnv.fontAlias`. If the core
 * named a family, each host would resolve it through its own font stack and
 * the two would drift apart — which is exactly what golden frames exist to
 * prevent.
 */

export interface Theme {
  id: string;
  mode: "dark" | "light";

  /** Behind everything. */
  plane: string;
  /** The plotting surface; palette validation is against this color. */
  surface: string;

  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;

  /** Hairline gridlines — must stay recessive. */
  grid: string;
  /** Axis and baseline rules. */
  axis: string;
  /** Zero / reference lines: readable, still not a series. */
  rule: string;

  /**
   * Categorical series colors, assigned by slot in fixed order and never
   * cycled. Validated against `surface` by the dataviz palette validator.
   */
  series: readonly string[];

  /**
   * Period shading. Deliberately neutral rather than hued: a hue here would
   * both compete with the series colors and imply a judgement about the
   * period, which the subject matter rules out.
   */
  bandExpansion: string;
  bandContraction: string;
  bandEdge: string;

  /** Region with no data — hatched, never drawn as zero. */
  hatch: string;

  playhead: string;
  playheadGlow: string;

  /** Caption plates and the source footer. */
  plate: string;
  plateInk: string;

  strokeSeries: number;
  strokeGrid: number;
  strokeAxis: number;
}

/**
 * Dark theme. Series slots 1–3 of the reference categorical palette, stepped
 * for a dark surface. Verified with the dataviz palette validator against
 * surface #0d1117 under `--pairs all` (small multiples): lightness band,
 * chroma floor, CVD separation (worst ΔE 9.4), normal-vision floor (worst
 * ΔE 20.9) and 3:1 contrast all pass.
 *
 * Three is also the cap: the fourth categorical slot puts yellow beside orange,
 * which fails the all-pairs floors. A fourth indicator needs its own page, not
 * a fourth color.
 */
export const inkSlate: Theme = {
  id: "ink-slate",
  mode: "dark",

  plane: "#08090d",
  surface: "#0d1117",

  inkPrimary: "#ffffff",
  inkSecondary: "#c3c2b7",
  inkMuted: "#898781",

  grid: "#1c222b",
  axis: "#2f3742",
  rule: "#454e5c",

  series: ["#3987e5", "#d95926", "#199e70"],

  bandExpansion: "rgba(255,255,255,0.045)",
  bandContraction: "rgba(255,255,255,0.105)",
  bandEdge: "rgba(255,255,255,0.16)",

  hatch: "rgba(137,135,129,0.30)",

  playhead: "#ffffff",
  playheadGlow: "rgba(255,255,255,0.22)",

  plate: "rgba(8,9,13,0.82)",
  plateInk: "#ffffff",

  strokeSeries: 3,
  strokeGrid: 1,
  strokeAxis: 1.5,
};

/**
 * Light theme. The same three hues re-stepped for a light surface — not an
 * inverted copy of the dark one.
 */
export const paperSlate: Theme = {
  id: "paper-slate",
  mode: "light",

  plane: "#f9f9f7",
  surface: "#fcfcfb",

  inkPrimary: "#0b0b0b",
  inkSecondary: "#52514e",
  inkMuted: "#898781",

  grid: "#e1e0d9",
  axis: "#c3c2b7",
  rule: "#a5a49c",

  series: ["#2a78d6", "#eb6834", "#1baf7a"],

  bandExpansion: "rgba(11,11,11,0.035)",
  bandContraction: "rgba(11,11,11,0.085)",
  bandEdge: "rgba(11,11,11,0.14)",

  hatch: "rgba(137,135,129,0.35)",

  playhead: "#0b0b0b",
  playheadGlow: "rgba(11,11,11,0.16)",

  plate: "rgba(252,252,251,0.86)",
  plateInk: "#0b0b0b",

  strokeSeries: 3,
  strokeGrid: 1,
  strokeAxis: 1.5,
};

export const THEMES = { "ink-slate": inkSlate, "paper-slate": paperSlate } as const;
export type ThemeId = keyof typeof THEMES;
