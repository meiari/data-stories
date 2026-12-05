/**
 * Dataset schemas.
 *
 * The provenance fields are not bureaucracy. This subject matter goes wrong in
 * specific, documented ways — a GDP series chained across base-year revisions,
 * a seasonally adjusted series plotted beside an unadjusted one, a definitional
 * change that moves a level without anything real happening — and each of those
 * produces a chart that looks authoritative and is quietly false. The schema
 * makes recording them mandatory so the footer can disclose them.
 */
import { z } from "zod";
import { DATE_RE, parseDate } from "../core/dates.ts";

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

export const FrequencySchema = z.enum(["M", "Q", "A"]);

/**
 * Where inside its period an observation is plotted. Recorded per series and
 * disclosed in the footer, because plotting an annual figure at 1 January
 * versus 1 July shifts a 60-year line by half a year of screen space.
 */
export const AnchorSchema = z.enum(["start", "mid", "end"]);

export const SourceSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  publisher: z.string().min(1),
  url: z.string().url(),
  retrievedAt: DateString.nullable(),
  license: z.string().min(1),
  licenseNote: z.string().optional(),
  /** Short form drawn in the on-screen footer. */
  shortCite: z.string().min(1),
  /** Raw payload under datasets/<slug>/raw/, if the fetcher stored one. */
  rawFile: z.string().nullable().default(null),
  sha256: z.string().nullable().default(null),
});

export const BreakSchema = z.object({
  at: DateString,
  note: z.string().min(1),
});

export const SeriesHeaderSchema = z.object({
  id: z.string().min(1),
  labelJa: z.string().min(1),
  unit: z.string(),
  frequency: FrequencySchema,
  anchor: AnchorSchema.default("mid"),
  coverage: z.object({ from: DateString, to: DateString }),
  /** null when the concept does not apply (e.g. an annual growth rate). */
  seasonallyAdjusted: z.boolean().nullable().default(null),
  /** Base year for an index or a chained real series. */
  baseYear: z.number().int().nullable().default(null),
  sourceId: z.string().min(1),
  /** Transformation applied to the published figures, if any. */
  transform: z.string().nullable().default(null),
  /** Definitional changes — drawn as a tick and listed in the footer. */
  breaks: z.array(BreakSchema).default([]),
  /**
   * Gap beyond which the line is broken rather than interpolated across.
   * Defaults to ~2.5 periods for the series' own frequency.
   */
  maxGapDays: z.number().positive().nullable().default(null),
  /** Age beyond which a readout shows "—" instead of a stale value. */
  staleAfterDays: z.number().positive().nullable().default(null),
});

export const ObservationSchema = z.object({
  x: DateString,
  /** null means "known to be missing", never "zero". */
  y: z.number().nullable(),
});

export const IndicatorSeriesSchema = z.object({
  header: SeriesHeaderSchema,
  points: z.array(ObservationSchema),
});

export const PeriodBandSchema = z.object({
  id: z.string().min(1),
  from: DateString,
  /** null = still running at the end of the data. */
  to: DateString.nullable(),
  kind: z.enum(["expansion", "contraction"]),
  /**
   * Conventional period name. It lives in the DATASET, never in a project
   * config, so every name that reaches the screen carries a citation.
   */
  name: z.string().nullable().default(null),
  nameSource: z.string().nullable().default(null),
});

export const MetaSchema = z.object({
  slug: z.string().min(1),
  titleJa: z.string().min(1),
  sources: z.array(SourceSchema).min(1),
  caveats: z.array(z.string()).default([]),
  collectedBy: z.string().min(1),
  collectedAt: DateString.nullable(),
  /**
   * null blocks final output and shows an 未査読 badge. Machine-fetched series
   * are auditable from raw/ + sha256; hand-transcribed tables are not, and this
   * is the field that keeps the difference visible.
   */
  reviewedBy: z.string().nullable().default(null),
  reviewedAt: DateString.nullable().default(null),
  /** true when some part of this dataset was typed in by hand. */
  hasTranscribedData: z.boolean().default(false),
  /**
   * true while the observations are placeholders rather than published
   * figures. The renderer draws an unmissable banner in every frame when this
   * is set — a page showing invented Japanese economic figures without saying
   * so is the worst failure this project can have, and it must not be possible
   * to reach it by forgetting a step.
   */
  synthetic: z.boolean().default(false),
  dataSha256: z.string().nullable().default(null),
});

export const DatasetSchema = z.object({
  meta: MetaSchema,
  series: z.array(IndicatorSeriesSchema).min(1),
  bands: z.array(PeriodBandSchema).default([]),
});

export type Source = z.infer<typeof SourceSchema>;
export type SeriesHeader = z.infer<typeof SeriesHeaderSchema>;
export type Observation = z.infer<typeof ObservationSchema>;
export type IndicatorSeries = z.infer<typeof IndicatorSeriesSchema>;
export type PeriodBand = z.infer<typeof PeriodBandSchema>;
export type Meta = z.infer<typeof MetaSchema>;
export type Dataset = z.infer<typeof DatasetSchema>;
export type RawDataset = z.input<typeof DatasetSchema>;
