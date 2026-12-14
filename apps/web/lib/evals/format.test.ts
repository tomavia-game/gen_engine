import { describe, expect, it } from "vitest";
import { formatDate, formatValue, ordinal, placeText, rankText, spreadText } from "./format";

describe("formatValue", () => {
  it("writes dollars so small amounts keep their digits", () => {
    expect(formatValue(0, "usd")).toBe("$0");
    expect(formatValue(0.00042, "usd")).toBe("$0.00042");
    expect(formatValue(0.0371, "usd")).toBe("$0.037");
    expect(formatValue(2.5, "usd")).toBe("$2.50");
    expect(formatValue(1234.4, "usd")).toBe("$1,234");
  });

  it("writes seconds, minutes and hours", () => {
    expect(formatValue(4.25, "seconds")).toBe("4.3 s");
    expect(formatValue(42.4, "seconds")).toBe("42 s");
    expect(formatValue(300, "seconds")).toBe("5 min");
    expect(formatValue(7200, "seconds")).toBe("2 h");
  });

  it("writes shares as percentages", () => {
    expect(formatValue(1, "share")).toBe("100%");
    expect(formatValue(0.875, "share")).toBe("88%");
    expect(formatValue(0.0625, "share")).toBe("6.3%");
    expect(formatValue(0, "share")).toBe("0%");
  });

  it("writes counts, bytes, scores and ratios", () => {
    expect(formatValue(12, "count")).toBe("12");
    expect(formatValue(3.45, "count")).toBe("3.5");
    expect(formatValue(0.25, "count")).toBe("0.25");
    expect(formatValue(840, "bytes")).toBe("840 B");
    expect(formatValue(2300, "bytes")).toBe("2.3 kB");
    expect(formatValue(3.5, "score")).toBe("3.50");
    expect(formatValue(0.4321, "ratio")).toBe("0.43");
    expect(formatValue(0.042, "ratio")).toBe("0.042");
    expect(formatValue(Number.NaN, "count")).toBe("–");
  });
});

describe("ordinal", () => {
  it("handles the teens", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(["1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "23rd", "101st", "111th"]);
  });
});

describe("formatDate", () => {
  it("prints the UTC day", () => {
    expect(formatDate("2026-12-14T23:30:00.000Z")).toBe("14 Dec 2026");
    expect(formatDate("not a date")).toBe("not a date");
  });
});

describe("ranks and spreads", () => {
  it("writes ties with '=' and unranked places with the reason", () => {
    expect(rankText(2, true)).toBe("=2");
    expect(rankText(3, false)).toBe("3");
    expect(placeText({ rank: 2, tied: true, of: 7 })).toBe("=2nd of 7");
    expect(placeText({ rank: 1, tied: false, of: 3 })).toBe("1st of 3");
    expect(placeText({ reason: "fewer than three repetitions" })).toBe("not ranked: fewer than three repetitions");
  });

  it("writes the spread across repetitions, and nothing for old files", () => {
    expect(spreadText({ mean: 0.5, min: 0, max: 1, n: 9, reps: 3, repMin: 0.4, repMax: 0.6 }, "share")).toBe("40% to 60% across 3 repetitions");
    expect(spreadText({ mean: 2, min: 2, max: 2, n: 3, reps: 3, repMin: 2, repMax: 2 }, "count")).toBe("2 in all 3 repetitions");
    expect(spreadText({ mean: 2, min: 2, max: 2, n: 3, reps: 1, repMin: 2, repMax: 2 }, "count")).toBe("2 in 1 repetition");
    expect(spreadText({ mean: 0.0012, min: 0, max: 1, n: 3, reps: 3, repMin: 0.00118, repMax: 0.00122 }, "usd")).toBe("$0.0012 in all 3 repetitions");
    expect(spreadText({ mean: 2, min: 2, max: 2, n: 3 }, "count")).toBeNull();
  });
});
