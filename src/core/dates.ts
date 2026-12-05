/**
 * UTC date handling.
 *
 * Everything in this engine is UTC. A dataset that says "1991-02" means that
 * calendar month and nothing else; letting a viewer's timezone shift it by a
 * few hours would move observations across month boundaries and silently
 * change which era band a point falls in.
 *
 * Only *parsing and formatting* live here. Which date an observation
 * represents — the difference between a month, a quarter and a year, and where
 * inside its period the point sits — is `src/data/align.ts`.
 */

export type Frequency = "M" | "Q" | "A";

/** `YYYY`, `YYYY-MM` or `YYYY-MM-DD`. */
export const DATE_RE = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/;

export function parseDate(s: string): number {
  const m = DATE_RE.exec(s);
  if (!m) throw new Error(`Bad date "${s}" — expected YYYY, YYYY-MM or YYYY-MM-DD`);
  const y = Number(m[1]);
  const mo = m[2] ? Number(m[2]) : 1;
  const d = m[3] ? Number(m[3]) : 1;
  if (mo < 1 || mo > 12) throw new Error(`Bad month in date "${s}"`);
  if (d < 1 || d > 31) throw new Error(`Bad day in date "${s}"`);
  const ms = Date.UTC(y, mo - 1, d);
  if (Number.isNaN(ms)) throw new Error(`Bad date "${s}"`);
  return ms;
}

/** True when the string is a well-formed date this engine accepts. */
export function isDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  try {
    parseDate(s);
    return true;
  } catch {
    return false;
  }
}

export function year(ms: number): number {
  return new Date(ms).getUTCFullYear();
}
export function month(ms: number): number {
  return new Date(ms).getUTCMonth() + 1;
}
export function day(ms: number): number {
  return new Date(ms).getUTCDate();
}

export function utc(y: number, mo = 1, d = 1): number {
  return Date.UTC(y, mo - 1, d);
}

/** Start of the period containing `ms`, at the given frequency. */
export function periodStart(ms: number, freq: Frequency): number {
  const y = year(ms);
  const mo = month(ms);
  switch (freq) {
    case "A":
      return utc(y, 1, 1);
    case "Q":
      return utc(y, Math.floor((mo - 1) / 3) * 3 + 1, 1);
    case "M":
      return utc(y, mo, 1);
  }
}

/** Exclusive end of the period containing `ms`. */
export function periodEnd(ms: number, freq: Frequency): number {
  const s = periodStart(ms, freq);
  const y = year(s);
  const mo = month(s);
  switch (freq) {
    case "A":
      return utc(y + 1, 1, 1);
    case "Q":
      return mo + 3 > 12 ? utc(y + 1, mo + 3 - 12, 1) : utc(y, mo + 3, 1);
    case "M":
      return mo + 1 > 12 ? utc(y + 1, 1, 1) : utc(y, mo + 1, 1);
  }
}

/**
 * How a Japanese reader names the period an observation covers.
 *
 * This is the label the readout shows, and it is load-bearing: a quarterly
 * series must say 「2019年4-6月期」, never 「2019年5月」. Presenting quarterly
 * data at monthly resolution is the most common way a chart like this becomes
 * quietly wrong.
 */
export function periodLabelJa(ms: number, freq: Frequency): string {
  const s = periodStart(ms, freq);
  const y = year(s);
  const mo = month(s);
  switch (freq) {
    case "A":
      return `${y}年`;
    case "Q":
      return `${y}年${mo}-${mo + 2}月期`;
    case "M":
      return `${y}年${mo}月`;
  }
}

export function formatYearMonthJa(ms: number): string {
  return `${year(ms)}年${month(ms)}月`;
}

const DAY_MS = 86_400_000;

/** Nominal length of one period, for gap and staleness thresholds. */
export function periodDays(freq: Frequency): number {
  switch (freq) {
    case "A":
      return 366;
    case "Q":
      return 92;
    case "M":
      return 31;
  }
}

export function daysBetween(aMs: number, bMs: number): number {
  return Math.abs(bMs - aMs) / DAY_MS;
}
