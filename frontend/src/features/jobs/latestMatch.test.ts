import { describe, expect, it } from "vitest";
import { latestMatchByJob } from "./JobsPage";
import type { MatchSummary } from "../../types/api";

const m = (id: string, jobId: string, score: number) => ({ id, jobId, score }) as MatchSummary;

describe("latestMatchByJob", () => {
  it("keeps the newest match per job (input is newest first)", () => {
    const map = latestMatchByJob([m("m3", "j1", 90), m("m2", "j2", 40), m("m1", "j1", 50)]);
    expect(map.get("j1")!.id).toBe("m3");
    expect(map.get("j2")!.id).toBe("m2");
    expect(map.size).toBe(2);
  });
});
