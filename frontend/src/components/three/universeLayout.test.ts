import { describe, expect, it } from "vitest";
import { layoutUniverse } from "./universeLayout";

describe("layoutUniverse", () => {
  const jobs = Array.from({ length: 30 }, (_, i) => ({ id: `job-${i}`, label: `Job ${i}`, match: null }));

  it("places each job at a stable position derived from its id", () => {
    const a = layoutUniverse(jobs);
    const b = layoutUniverse([...jobs].reverse());
    const byId = (list: typeof a) => new Map(list.map((s) => [s.id, [s.x, s.y, s.z]]));
    expect(byId(a)).toEqual(byId(b));
  });

  it("keeps stars within the galaxy disc", () => {
    for (const s of layoutUniverse(jobs)) {
      const r = Math.hypot(s.x, s.z);
      expect(r).toBeGreaterThanOrEqual(1.4);
      expect(r).toBeLessThanOrEqual(6.8);
      expect(Math.abs(s.y)).toBeLessThanOrEqual(0.3);
    }
  });

  it("draws matched roles larger, strong matches largest", () => {
    const [strong, moderate, none] = layoutUniverse([
      { id: "a", label: "", match: "STRONG_MATCH" },
      { id: "b", label: "", match: "MODERATE_MATCH" },
      { id: "c", label: "", match: null },
    ]);
    expect(strong!.size).toBeGreaterThan(moderate!.size);
    expect(moderate!.size).toBeGreaterThan(none!.size);
  });
});
