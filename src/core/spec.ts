/**
 * The video spec: what a project file declares.
 *
 * Specs are TS modules rather than JSON so that both hosts consume the same
 * artifact — the browser imports them through `import.meta.glob`, the CLI
 * imports them directly. There is no JSON build step, so what the page plays
 * and what a frame export draws cannot drift apart.
 *
 * `editorial` is required and length-floored on purpose. A catalogue of videos
 * that differ only in their data is exactly what platform policies on
 * mass-produced content target, so the thing that makes each one distinct is
 * a schema requirement, not a guideline.
 */
import { z } from "zod";
import { DATE_RE, parseDate } from "./dates.ts";
import type { Theme } from "./theme.ts";
import { THEMES } from "./theme.ts";

const DateString = z
  .string()
  .regex(DATE_RE, "expected YYYY, YYYY-MM or YYYY-MM-DD")
  .refine((s) => {
    try {
      parseDate(s);
      return true;
    } catch {
      return false;
    }
  }, "not a real calendar date");

const Slug = z
  .string()
  .min(1)
  .regex(/^[a-z0-9][a-z0-9-]*$/, "lowercase letters, digits and hyphens only");

export const DesignSchema = z.object({
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  fps: z.number().int().min(1).max(120),
});

export const PacingSchema = z.object({
  introSec: z.number().min(0),
  outroSec: z.number().min(0),
});

export const CaptionSchema = z.object({
  text: z.string().min(2, "too short to be a real hook"),
  inSec: z.number().min(0).default(0.3),
  holdSec: z.number().min(0.5).default(2.5),
});

/**
 * The highlight names a DATE, not a second. The second it lands on is derived
 * by the timeline. Specifying both would let the caption name a year the
 * playhead is not standing on.
 */
export const HighlightSchema = z.object({
  at: DateString,
  label: z.string().min(2),
  holdSec: z.number().min(0.5).default(2.4),
});

export const EditorialSchema = z.object({
  hook: CaptionSchema,
  highlight: HighlightSchema,
  closer: z.object({ text: z.string().min(2) }),
  /** Source ids that must resolve against the bound dataset's meta.json. */
  sources: z.array(z.string().min(1)).min(1, "every video must cite at least one source"),
});

export const InteractiveSchema = z.object({
  autoplayInView: z.boolean().default(true),
  loop: z.boolean().default(true),
  seriesToggles: z.boolean().default(true),
  hoverInspect: z.boolean().default(true),
  chapters: z.enum(["eras", "dwells", "none"]).default("eras"),
});

/**
 * Differences the interactive host is allowed to have from an exported frame.
 *
 * Kept as an explicit, short list so divergence is a deliberate and reviewable
 * act. Anything not named here must render identically in both hosts.
 */
export const INTERACTIVE_EXTRAS = ["ghostFuture", "hoverCrosshair", "hitRegions"] as const;
export type InteractiveExtra = (typeof INTERACTIVE_EXTRAS)[number];

export const VideoSpecSchema = z.object({
  id: Slug,
  title: z.string().min(1),
  design: DesignSchema,
  durationSec: z.number().positive().max(600),
  template: z.string().min(1),
  dataset: Slug,
  theme: z.custom<Theme>((v) => typeof v === "object" && v !== null && "series" in (v as object), {
    message: "theme must be a Theme object (import one from @engine/themes)",
  }),
  pacing: PacingSchema,
  /** Validated by the template's own options schema in resolveSpec(). */
  templateOptions: z.unknown(),
  editorial: EditorialSchema,
  interactive: InteractiveSchema.prefault({}),
  interactiveExtras: z.array(z.enum(INTERACTIVE_EXTRAS)).default([]),
});

export type VideoSpec = z.infer<typeof VideoSpecSchema>;
export type VideoSpecInput = z.input<typeof VideoSpecSchema>;

/**
 * Author-facing entry point. Parses eagerly so a malformed config fails at
 * import time — in the dev server overlay and in the CLI alike — rather than
 * halfway through a render.
 */
export function defineVideo(spec: VideoSpecInput): VideoSpec {
  const parsed = VideoSpecSchema.safeParse(spec);
  if (!parsed.success) {
    const where = typeof spec?.id === "string" ? `project "${spec.id}"` : "project config";
    throw new Error(`Invalid ${where}:\n${formatIssues(parsed.error)}`);
  }
  return parsed.data;
}

export function formatIssues(err: z.ZodError): string {
  return err.issues.map((i) => `  • ${i.path.join(".") || "(root)"}: ${i.message}`).join("\n");
}

/**
 * A spec with its template options parsed and its derived values computed.
 * This is the object the engine and the audit trail both see.
 */
export interface ResolvedSpec<O = unknown> {
  spec: VideoSpec;
  options: O;
  totalFrames: number;
  theme: Theme;
}

export function resolveSpec<O>(spec: VideoSpec, optionsSchema: z.ZodType<O>): ResolvedSpec<O> {
  const parsed = optionsSchema.safeParse(spec.templateOptions);
  if (!parsed.success) {
    throw new Error(
      `Invalid templateOptions for project "${spec.id}" (template "${spec.template}"):\n${formatIssues(parsed.error)}`,
    );
  }
  return {
    spec,
    options: parsed.data,
    totalFrames: Math.round(spec.durationSec * spec.design.fps),
    theme: spec.theme,
  };
}

export function themeById(id: string): Theme {
  const t = (THEMES as Record<string, Theme>)[id];
  if (!t) throw new Error(`Unknown theme "${id}". Known: ${Object.keys(THEMES).join(", ")}`);
  return t;
}
