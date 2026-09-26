import { describe, expect, it } from "vitest";
import { computeApplicationAnalytics } from "../../../src/services/applications/analyticsService";
import { makeApplication, makeStatusChange } from "./fixtures";
import { ApplicationStatus } from "../../../src/domain/applications/types";

/** Builds an application plus a history that walked it through `path`. */
function walked(id: string, path: ApplicationStatus[]) {
  const app = makeApplication({ id, status: path[path.length - 1]! });
  const history = path.map((toStatus, i) =>
    makeStatusChange({ id: `${id}-h${i}`, applicationId: id, fromStatus: i === 0 ? null : path[i - 1]!, toStatus })
  );
  return { app, history };
}

describe("computeApplicationAnalytics", () => {
  it("reports null rates, not 0%, when nothing has been submitted", () => {
    const { app, history } = walked("a1", ["PLANNED"]);
    const analytics = computeApplicationAnalytics([app], history);
    expect(analytics.submitted).toBe(0);
    expect(analytics.rates).toEqual({ response: null, interview: null, offer: null });
  });

  it("counts milestones an application ever reached, even after it moved on or was archived", () => {
    const a = walked("a", ["APPLIED", "INTERVIEWING", "REJECTED", "ARCHIVED"]);
    const b = walked("b", ["APPLIED", "OFFER", "WITHDRAWN"]); // declined offer
    const c = walked("c", ["APPLIED"]);
    const d = walked("d", ["PLANNED"]);

    const analytics = computeApplicationAnalytics(
      [a.app, b.app, c.app, d.app],
      [...a.history, ...b.history, ...c.history, ...d.history]
    );

    expect(analytics.total).toBe(4);
    expect(analytics.submitted).toBe(3);
    expect(analytics.responded).toBe(2);
    expect(analytics.interviewed).toBe(1);
    expect(analytics.offers).toBe(1);
    expect(analytics.rejected).toBe(1);
    expect(analytics.withdrawn).toBe(1);
    expect(analytics.archived).toBe(1);
    expect(analytics.active).toBe(2); // c (APPLIED) and d (PLANNED)
    expect(analytics.rates).toEqual({ response: 66.7, interview: 33.3, offer: 33.3 });
  });

  it("counts every status in byStatus, including zeros", () => {
    const { app, history } = walked("a1", ["APPLIED"]);
    const analytics = computeApplicationAnalytics([app], history);
    expect(Object.keys(analytics.byStatus)).toHaveLength(10);
    expect(analytics.byStatus.APPLIED).toBe(1);
    expect(analytics.byStatus.OFFER).toBe(0);
  });

  it("counts an application with a submission date as submitted even if withdrawn before any response", () => {
    const app = makeApplication({ id: "w", status: "WITHDRAWN", appliedAt: "2026-01-02T00:00:00.000Z" });
    const history = [makeStatusChange({ id: "w-h0", applicationId: "w", toStatus: "WITHDRAWN" })];
    expect(computeApplicationAnalytics([app], history).submitted).toBe(1);
  });

  it("ignores history rows for applications it wasn't given (e.g. deleted ones)", () => {
    const { app, history } = walked("kept", ["APPLIED"]);
    const stray = makeStatusChange({ id: "stray", applicationId: "gone", toStatus: "OFFER" });
    const analytics = computeApplicationAnalytics([app], [...history, stray]);
    expect(analytics.offers).toBe(0);
  });
});
