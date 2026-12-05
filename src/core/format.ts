/**
 * Number formatting for on-screen readouts.
 *
 * A tiny deliberate subset rather than Intl.NumberFormat: Intl's output varies
 * with the host's ICU build, and a golden frame that changes when Node is
 * upgraded is a golden frame nobody trusts.
 *
 * Spec grammar: [+][,]<integer digits>.<fraction digits>f
 *   "0.1f"   → 2.1      "+0.1f"  → +2.1 / −1.2
 *   "0.2f"   → 1.08     "0,0"    → 38,915
 */
const SPEC_RE = /^(\+?)(,?)0(?:\.(\d+))?f?$/;

/** U+2212 MINUS SIGN — the hyphen-minus is too short to read at display size. */
export const MINUS = "−";

export function formatNumber(value: number, spec: string): string {
  const m = SPEC_RE.exec(spec);
  if (!m) throw new Error(`Bad number format spec "${spec}"`);
  const [, plus, group, decimalsRaw] = m;
  const decimals = decimalsRaw ? Number(decimalsRaw) : 0;

  if (!Number.isFinite(value)) return "—";

  const negative = value < 0 || Object.is(value, -0);
  const abs = Math.abs(value);
  let body = abs.toFixed(decimals);

  if (group === ",") {
    const [int = "0", frac] = body.split(".");
    body = int.replace(/\B(?=(\d{3})+(?!\d))/g, ",") + (frac ? "." + frac : "");
  }

  // Rounding can turn -0.04 into "0.0"; a signed zero reads as a real value.
  const roundsToZero = Number(body.replace(/,/g, "")) === 0;
  const sign = negative && !roundsToZero ? MINUS : plus === "+" && !roundsToZero ? "+" : "";
  return sign + body;
}

/** Value plus unit, with the spacing Japanese typography expects. */
export function formatWithUnit(value: number, spec: string, unit: string): string {
  const n = formatNumber(value, spec);
  if (!unit) return n;
  // Percent and degree signs bind tight; word-like units take a thin gap.
  return /^[%°‰]/.test(unit) ? n + unit : n + " " + unit;
}
