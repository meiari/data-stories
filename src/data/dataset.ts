/**
 * Dataset parsing and validation.
 *
 * Host-neutral: the browser fetches JSON through `import.meta.glob` and the
 * CLI reads it off disk, but both hand the same plain object to `parseDataset`.
 */
import { DatasetSchema, type Dataset, type PeriodBand } from "./schemas.ts";
import { formatIssues } from "../core/spec.ts";
import { parseDate } from "../core/dates.ts";
import { alignSeries, type AlignedSeries } from "./align.ts";

export interface ValidationIssue {
  level: "error" | "warning";
  where: string;
  message: string;
}

export function parseDataset(raw: unknown, slug: string): Dataset {
  const parsed = DatasetSchema.safeParse(raw);
  if (!parsed.success) {
    throw new Error(`Invalid dataset "${slug}":\n${formatIssues(parsed.error)}`);
  }
  return parsed.data;
}

/**
 * Licences that permit redistribution of the values themselves. Anything
 * outside this list is flagged: market index levels in particular are
 * commonly licensed, and republishing them in a public page is a real
 * problem rather than a stylistic one.
 */
const PERMISSIVE_LICENSE = /^(CC0|CC BY|CC-BY|Public Domain|PDM|ODbL|政府標準利用規約|Government of Japan Standard Terms)/i;

/**
 * Cross-checks the schema cannot express. Returns issues rather than throwing
 * so the CLI can report all of them at once.
 */
export function validateDataset(ds: Dataset): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const err = (where: string, message: string) => issues.push({ level: "error", where, message });
  const warn = (where: string, message: string) => issues.push({ level: "warning", where, message });

  const sourceIds = new Set(ds.meta.sources.map((s) => s.id));
  const seen = new Set<string>();

  for (const s of ds.series) {
    const h = s.header;
    const where = `series.${h.id}`;

    if (seen.has(h.id)) err(where, `duplicate series id "${h.id}"`);
    seen.add(h.id);

    if (!sourceIds.has(h.sourceId)) {
      err(where, `sourceId "${h.sourceId}" is not declared in meta.sources`);
    }

    const covFrom = parseDate(h.coverage.from);
    const covTo = parseDate(h.coverage.to);
    if (covTo <= covFrom) err(where, `coverage.to (${h.coverage.to}) must be after coverage.from`);

    let prev = -Infinity;
    const xs = new Set<string>();
    for (const p of s.points) {
      const t = parseDate(p.x);
      if (t <= prev) err(where, `observations must be in strictly increasing date order (at ${p.x})`);
      prev = t;
      if (xs.has(p.x)) err(where, `duplicate observation date ${p.x}`);
      xs.add(p.x);
      if (t < covFrom || t > covTo) {
        err(where, `observation ${p.x} lies outside declared coverage ${h.coverage.from}..${h.coverage.to}`);
      }
      if (p.y !== null && !Number.isFinite(p.y)) err(where, `non-finite value at ${p.x}`);
    }

    if (s.points.length === 0) err(where, "series has no observations");
    if (s.points.every((p) => p.y === null)) warn(where, "series has no non-null values");

    // A chained real series that spans a rebasing needs the caveat on screen.
    if (h.baseYear !== null && h.transform === null && /GDP|実質/.test(h.labelJa)) {
      const spanYears = (covTo - covFrom) / (365.25 * 86_400_000);
      if (spanYears > 20 && ds.meta.caveats.length === 0) {
        warn(
          where,
          `spans ${spanYears.toFixed(0)} years with baseYear ${h.baseYear} but the dataset declares no caveats — ` +
            `a long real series almost certainly crosses a base-year revision`,
        );
      }
    }
  }

  // Mixing seasonally adjusted and unadjusted series is a silent error, so it
  // has to be at least declared.
  const saFlags = new Set(ds.series.map((s) => s.header.seasonallyAdjusted));
  if (saFlags.has(true) && saFlags.has(false)) {
    warn("dataset", "mixes seasonally adjusted and unadjusted series — say so in meta.caveats");
  }

  for (const src of ds.meta.sources) {
    if (!PERMISSIVE_LICENSE.test(src.license)) {
      warn(
        `sources.${src.id}`,
        `license "${src.license}" is not a known permissive licence. Republishing these values may be ` +
          `restricted (market index levels usually are). Confirm before publishing.`,
      );
    }
    if (src.rawFile === null && ds.meta.reviewedBy === null) {
      warn(
        `sources.${src.id}`,
        `no raw file recorded and the dataset is unreviewed — these values cannot be audited`,
      );
    }
  }

  issues.push(...validateBands(ds.bands));

  if (ds.meta.reviewedBy === null) {
    warn("meta", "reviewedBy is null — dataset is unreviewed and will render with an 未査読 badge");
  }

  return issues;
}

function validateBands(bands: PeriodBand[]): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const ids = new Set<string>();
  const sorted = [...bands].sort((a, b) => parseDate(a.from) - parseDate(b.from));
  let prevTo = -Infinity;
  let prevId = "";

  for (const b of sorted) {
    const where = `bands.${b.id}`;
    if (ids.has(b.id)) issues.push({ level: "error", where, message: `duplicate band id "${b.id}"` });
    ids.add(b.id);

    const from = parseDate(b.from);
    const to = b.to === null ? Infinity : parseDate(b.to);
    if (to <= from) issues.push({ level: "error", where, message: `to (${b.to}) must be after from (${b.from})` });
    if (from < prevTo) {
      issues.push({
        level: "error",
        where,
        message: `overlaps the previous band "${prevId}" — business-cycle phases must not overlap`,
      });
    }
    if (b.name !== null && b.nameSource === null) {
      issues.push({
        level: "error",
        where,
        message: `band is named "${b.name}" but has no nameSource — every period name on screen needs a citation`,
      });
    }
    prevTo = to;
    prevId = b.id;
  }
  return issues;
}

export interface BoundDataset {
  dataset: Dataset;
  aligned: Map<string, AlignedSeries>;
}

export function bindDataset(ds: Dataset): BoundDataset {
  const aligned = new Map<string, AlignedSeries>();
  for (const s of ds.series) aligned.set(s.header.id, alignSeries(s));
  return { dataset: ds, aligned };
}
