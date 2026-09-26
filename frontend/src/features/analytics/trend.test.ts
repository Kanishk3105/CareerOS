import { describe, expect, it } from "vitest";
import { monthlyCounts } from "./trend";

describe("monthlyCounts", () => {
  const now = new Date(2026, 8, 20); // Sep 2026, local time

  it("returns the last N months, oldest first, including empty months", () => {
    const buckets = monthlyCounts([], now, 6);
    expect(buckets).toHaveLength(6);
    expect(buckets.every((b) => b.count === 0)).toBe(true);
    expect(buckets[5]!.key).toBe("2026-8");
    expect(buckets[0]!.key).toBe("2026-3");
  });

  it("counts items into their local month and ignores older ones", () => {
    const dates = [new Date(2026, 8, 1), new Date(2026, 8, 30), new Date(2026, 6, 15), new Date(2025, 1, 1)].map((d) => d.toISOString());
    const buckets = monthlyCounts(dates, now, 6);
    expect(buckets.find((b) => b.key === "2026-8")!.count).toBe(2);
    expect(buckets.find((b) => b.key === "2026-6")!.count).toBe(1);
    expect(buckets.reduce((n, b) => n + b.count, 0)).toBe(3);
  });

  it("handles year boundaries", () => {
    const buckets = monthlyCounts([new Date(2025, 11, 5).toISOString()], new Date(2026, 1, 10), 3);
    expect(buckets.map((b) => b.key)).toEqual(["2025-11", "2026-0", "2026-1"]);
    expect(buckets[0]!.count).toBe(1);
  });
});
