/**
 * Frequency alignment — the highest-value test in the suite.
 *
 * Every assertion here corresponds to a way this chart could look right and be
 * wrong. Pixel goldens catch "it moved"; these catch "it lied".
 */
import { describe, it, expect } from "vitest";
import { alignSeries, sampleAt, revealSegment, gapRanges, uncoveredRanges } from "@engine/data/align.ts";
import { IndicatorSeriesSchema, type IndicatorSeries } from "@engine/data/schemas.ts";
import { parseDate } from "@engine/core/dates.ts";

function series(partial: {
  id: string;
  frequency: "M" | "Q" | "A";
  anchor?: "start" | "mid" | "end";
  coverage: { from: string; to: string };
  points: Array<[string, number | null]>;
  maxGapDays?: number | null;
  staleAfterDays?: number | null;
}): IndicatorSeries {
  return IndicatorSeriesSchema.parse({
    header: {
      id: partial.id,
      labelJa: partial.id,
      unit: "%",
      frequency: partial.frequency,
      anchor: partial.anchor ?? "mid",
      coverage: partial.coverage,
      sourceId: "test-source",
      maxGapDays: partial.maxGapDays ?? null,
      staleAfterDays: partial.staleAfterDays ?? null,
    },
    points: partial.points.map(([x, y]) => ({ x, y })),
  });
}

const at = (s: string) => parseDate(s);

describe("period labelling — a series must never claim a resolution it lacks", () => {
  const annual = alignSeries(
    series({
      id: "gdp",
      frequency: "A",
      coverage: { from: "2015", to: "2021" },
      points: [
        ["2018", 0.6],
        ["2019", -0.4],
        ["2020", -4.1],
      ],
    }),
  );

  const quarterly = alignSeries(
    series({
      id: "idx",
      frequency: "Q",
      coverage: { from: "2018-01", to: "2021-12" },
      points: [
        ["2019-01", 101],
        ["2019-04", 103],
        ["2019-07", 99],
        ["2019-10", 97],
      ],
    }),
  );

  const monthly = alignSeries(
    series({
      id: "unemp",
      frequency: "M",
      coverage: { from: "2018-01", to: "2021-12" },
      points: [
        ["2019-05", 2.4],
        ["2019-06", 2.3],
        ["2019-07", 2.2],
      ],
    }),
  );

  it("labels an annual observation by its year, not the playhead's month", () => {
    const s = sampleAt(annual, at("2019-06-15"));
    expect(s.status).toBe("ok");
    expect(s.y).toBe(-0.4);
    expect(s.periodLabel).toBe("2019年");
  });

  it("labels a quarterly observation by its quarter", () => {
    const s = sampleAt(quarterly, at("2019-05-20"));
    expect(s.status).toBe("ok");
    expect(s.y).toBe(103);
    expect(s.periodLabel).toBe("2019年4-6月期");
  });

  it("labels a monthly observation by its month", () => {
    const s = sampleAt(monthly, at("2019-06-20"));
    expect(s.status).toBe("ok");
    expect(s.y).toBe(2.3);
    expect(s.periodLabel).toBe("2019年6月");
  });

  it("does not reveal an observation before its period has begun", () => {
    // The 2020 annual figure is mid-anchored at 1 July 2020, but it must not
    // appear in the readout in, say, March 2020 — nor may the 2019 figure be
    // skipped in favour of it.
    const s = sampleAt(annual, at("2020-03-01"));
    expect(s.periodLabel).toBe("2020年");
    expect(s.y).toBe(-4.1);
    const before = sampleAt(quarterly, at("2019-03-31"));
    expect(before.periodLabel).toBe("2019年1-3月期");
    expect(before.y).toBe(101);
  });
});

describe("coverage — a series that has not started yet shows nothing", () => {
  const late = alignSeries(
    series({
      id: "late",
      frequency: "M",
      coverage: { from: "1980-01", to: "1990-12" },
      points: [
        ["1980-01", 5],
        ["1980-02", 6],
      ],
    }),
  );

  it("reports uncovered before the series begins", () => {
    const s = sampleAt(late, at("1975-06"));
    expect(s.status).toBe("uncovered");
    expect(s.y).toBeNull();
    expect(s.periodLabel).toBeNull();
  });

  it("never returns zero for an uncovered period", () => {
    for (const d of ["1960-01", "1970-01", "1979-12"]) {
      expect(sampleAt(late, at(d)).y).toBeNull();
    }
  });

  it("reports the uncovered range so the row can be hatched", () => {
    const ranges = uncoveredRanges(late, at("1960-01"), at("2000-01"));
    expect(ranges).toHaveLength(2);
    expect(ranges[0]!.fromMs).toBe(at("1960-01"));
    expect(ranges[0]!.toMs).toBe(at("1980-01"));
    expect(ranges[1]!.fromMs).toBe(at("1990-12"));
  });
});

describe("staleness — an old value is not a current value", () => {
  const stops = alignSeries(
    series({
      id: "stops",
      frequency: "M",
      coverage: { from: "1995-01", to: "2020-12" },
      points: [
        ["1998-01", 3.5],
        ["1998-02", 3.6],
      ],
    }),
  );

  it("shows the value while it is current", () => {
    expect(sampleAt(stops, at("1998-02-15")).status).toBe("ok");
  });

  it("goes stale rather than carrying 1998 into 2010", () => {
    const s = sampleAt(stops, at("2010-01"));
    expect(s.status).toBe("stale");
    expect(s.y).toBeNull();
    // The period is still named, so the UI can say what it last knew.
    expect(s.periodLabel).toBe("1998年2月");
  });

  it("measures age from the end of the period, not its anchor", () => {
    const annual = alignSeries(
      series({
        id: "a",
        frequency: "A",
        coverage: { from: "2015", to: "2025" },
        points: [["2019", 1.2]],
      }),
    );
    // Mid-anchored at 1 July 2019, but the 2019 figure describes all of 2019 —
    // it is not stale in March 2020.
    expect(sampleAt(annual, at("2020-03")).status).toBe("ok");
  });
});

describe("gaps — a hole in the data is never a straight line through it", () => {
  const gappy = alignSeries(
    series({
      id: "gappy",
      frequency: "M",
      coverage: { from: "2000-01", to: "2002-12" },
      points: [
        ["2000-01", 1],
        ["2000-02", 2],
        // 14-month hole
        ["2001-04", 9],
        ["2001-05", 10],
      ],
    }),
  );

  it("breaks the line into separate segments", () => {
    expect(gappy.segments).toHaveLength(2);
    expect(gappy.segments[0]!.points.map((p) => p.y)).toEqual([1, 2]);
    expect(gappy.segments[1]!.points.map((p) => p.y)).toEqual([9, 10]);
  });

  it("reports the gap so it can be hatched", () => {
    const gaps = gapRanges(gappy);
    expect(gaps).toHaveLength(1);
    expect(gaps[0]!.toMs - gaps[0]!.fromMs).toBeGreaterThan(300 * 86_400_000);
  });

  it("goes stale inside the gap instead of interpolating across it", () => {
    const s = sampleAt(gappy, at("2000-10"));
    expect(s.status).toBe("stale");
    expect(s.y).toBeNull();
  });

  it("splits at an explicit null and reports it as missing", () => {
    const withNull = alignSeries(
      series({
        id: "n",
        frequency: "M",
        coverage: { from: "2000-01", to: "2000-12" },
        points: [
          ["2000-01", 1],
          ["2000-02", null],
          ["2000-03", 3],
        ],
      }),
    );
    expect(withNull.segments).toHaveLength(2);
    const s = sampleAt(withNull, at("2000-02-15"));
    expect(s.status).toBe("missing");
    expect(s.y).toBeNull();
    expect(s.periodLabel).toBe("2000年2月");
  });
});

describe("reveal — drawing interpolates, the readout never does", () => {
  const s = alignSeries(
    series({
      id: "r",
      frequency: "M",
      anchor: "start",
      coverage: { from: "2000-01", to: "2000-12" },
      points: [
        ["2000-01", 0],
        ["2000-02", 10],
        ["2000-03", 20],
      ],
    }),
  );

  it("grows the drawn path smoothly between observations", () => {
    const mid = at("2000-01-16"); // roughly halfway into January
    const pts = revealSegment(s.segments[0]!, mid)!;
    expect(pts).toHaveLength(2);
    expect(pts[1]!.y).toBeGreaterThan(0);
    expect(pts[1]!.y).toBeLessThan(10);
  });

  it("returns nothing before the segment starts", () => {
    expect(revealSegment(s.segments[0]!, at("1999-06"))).toBeNull();
  });

  it("does not let that interpolation reach the readout", () => {
    // Same instant as the smooth path above: the reported value is still
    // January's published figure, not the interpolated one.
    const sample = sampleAt(s, at("2000-01-16"));
    expect(sample.y).toBe(0);
    expect(sample.periodLabel).toBe("2000年1月");
  });
});

describe("mixed frequencies at one playhead", () => {
  const annual = alignSeries(
    series({ id: "a", frequency: "A", coverage: { from: "2015", to: "2021" }, points: [["2019", 1.1]] }),
  );
  const quarterly = alignSeries(
    series({
      id: "q",
      frequency: "Q",
      coverage: { from: "2019-01", to: "2021-12" },
      points: [
        ["2019-04", 50],
        ["2019-07", 55],
      ],
    }),
  );
  const monthly = alignSeries(
    series({
      id: "m",
      frequency: "M",
      coverage: { from: "2019-01", to: "2021-12" },
      points: [
        ["2019-08", 2.2],
        ["2019-09", 2.4],
      ],
    }),
  );

  it("each series reports its own resolution at the same instant", () => {
    const t = at("2019-09-20");
    expect(sampleAt(annual, t)).toMatchObject({ y: 1.1, periodLabel: "2019年" });
    expect(sampleAt(quarterly, t)).toMatchObject({ y: 55, periodLabel: "2019年7-9月期" });
    expect(sampleAt(monthly, t)).toMatchObject({ y: 2.4, periodLabel: "2019年9月" });
  });

  it("a probe sweep never invents a value outside the published set", () => {
    const published = new Set([1.1, 50, 55, 2.2, 2.4]);
    for (let y = 2015; y <= 2021; y++) {
      for (let mo = 1; mo <= 12; mo++) {
        const t = at(`${y}-${String(mo).padStart(2, "0")}`);
        for (const s of [annual, quarterly, monthly]) {
          const v = sampleAt(s, t).y;
          if (v !== null) expect(published.has(v)).toBe(true);
        }
      }
    }
  });
});

describe("anchors", () => {
  it("places observations at the configured point in their period", () => {
    const mk = (anchor: "start" | "mid" | "end") =>
      alignSeries(
        series({
          id: anchor,
          frequency: "A",
          anchor,
          coverage: { from: "2000", to: "2001" },
          points: [["2000", 1]],
        }),
      ).points[0]!.tMs;

    expect(mk("start")).toBe(at("2000-01-01"));
    expect(mk("end")).toBe(at("2000-12-31"));
    expect(mk("mid")).toBeGreaterThan(at("2000-06-01"));
    expect(mk("mid")).toBeLessThan(at("2000-08-01"));
  });
});
