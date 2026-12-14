import { describe, expect, it } from "vitest";
import { formatDate, formatValue, ordinal } from "./format";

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
