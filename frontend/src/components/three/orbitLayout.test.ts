import { describe, expect, it } from "vitest";
import { layoutOrbit, OrbitInput, RING_FOR_STATUS } from "./orbitLayout";

const app = (id: string, status: OrbitInput["status"], priority: OrbitInput["priority"] = "MEDIUM"): OrbitInput => ({ id, status, priority, label: id });

describe("layoutOrbit", () => {
  it("places each application on the ring for its stage, closer to the centre as it advances", () => {
    const bodies = layoutOrbit([app("a", "PLANNED"), app("b", "APPLIED"), app("c", "INTERVIEWING"), app("d", "OFFER")]);
    const ring = (id: string) => bodies.find((b) => b.id === id)!.ring;
    expect(ring("a")).toBeGreaterThan(ring("b"));
    expect(ring("b")).toBeGreaterThan(ring("c"));
    expect(ring("c")).toBeGreaterThan(ring("d"));
    for (const b of bodies) {
      expect(Math.hypot(b.x, b.z)).toBeCloseTo(b.ring, 5);
    }
  });

  it("is deterministic and independent of input order", () => {
    const input = [app("x1", "APPLIED"), app("x2", "APPLIED"), app("x3", "SCREENING")];
    const a = layoutOrbit(input);
    const b = layoutOrbit([...input].reverse());
    expect(a).toEqual(b);
  });

  it("leaves archived applications out of the active picture", () => {
    expect(layoutOrbit([app("gone", "ARCHIVED")])).toEqual([]);
    expect(RING_FOR_STATUS.ARCHIVED).toBeUndefined();
  });

  it("fades ended applications and marks overdue ones", () => {
    const bodies = layoutOrbit([app("r", "REJECTED"), app("o", "APPLIED")], new Set(["o"]));
    expect(bodies.find((b) => b.id === "r")!.faded).toBe(true);
    expect(bodies.find((b) => b.id === "o")!.overdue).toBe(true);
  });

  it("sizes bodies by priority", () => {
    const bodies = layoutOrbit([app("low", "APPLIED", "LOW"), app("urgent", "APPLIED", "URGENT")]);
    expect(bodies.find((b) => b.id === "urgent")!.size).toBeGreaterThan(bodies.find((b) => b.id === "low")!.size);
  });

  it("spreads several applications on one ring instead of stacking them", () => {
    const bodies = layoutOrbit(Array.from({ length: 6 }, (_, i) => app(`p${i}`, "APPLIED")));
    const angles = bodies.map((b) => Math.round(Math.atan2(b.z, b.x) * 100));
    expect(new Set(angles).size).toBe(6);
  });
});
