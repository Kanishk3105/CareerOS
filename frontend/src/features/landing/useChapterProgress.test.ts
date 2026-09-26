import { describe, expect, it } from "vitest";
import { chapterAt, MeasuredSection } from "./useChapterProgress";

const flow = (top: number, height = 1000): MeasuredSection => ({ top, height, span: 1, mode: "flow" });

describe("chapterAt", () => {
  it("is 0 at the very top", () => {
    expect(chapterAt([flow(0), flow(1000)], 0, 900)).toBe(0);
  });

  it("gives a continuous value through flowing sections", () => {
    expect(chapterAt([flow(0), flow(1000), flow(2000)], 500, 900)).toBeCloseTo(0.5);
    expect(chapterAt([flow(0), flow(1000), flow(2000)], 1250, 900)).toBeCloseTo(1.25);
  });

  it("clamps within the last section", () => {
    expect(chapterAt([flow(0), flow(1000)], 5000, 900)).toBe(2);
  });

  it("spreads a pinned section's scroll across all the chapters it spans", () => {
    // Hero, then a 4-chapter pinned track 3600px tall in a 900px viewport.
    const pinned = (top: number): MeasuredSection => ({ top, height: 3600, span: 4, mode: "pin" });
    // Pin just engaged: first track chapter.
    expect(chapterAt([flow(-1000), pinned(0), flow(3600)], 495, 900)).toBeCloseTo(1);
    // Halfway through the pinned scroll (2700px of travel): two chapters in.
    expect(chapterAt([flow(-2350), pinned(-1350), flow(2250)], 495, 900)).toBeCloseTo(3);
    // After the track, the next section continues from chapter 5.
    expect(chapterAt([flow(-4000), pinned(-3000), flow(400)], 495, 900)).toBeCloseTo(5.095);
  });
});
