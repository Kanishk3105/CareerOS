import { describe, expect, it } from "vitest";
import { calculateDashboardActions } from "../../../src/services/dashboard/actionService";
import { ApplicationSummary, ProfileSummary } from "../../../src/domain/dashboard/types";

const completeProfile: ProfileSummary = {
  displayName: "Ada",
  currentRole: "Engineer",
  status: "COMPLETE",
  completenessPercentage: 90,
};

describe("calculateDashboardActions", () => {
  it("recommends creating a profile when none exists, as the highest priority", () => {
    const actions = calculateDashboardActions(null, [], []);
    expect(actions[0]).toMatchObject({ category: "PROFILE", priority: "HIGH" });
  });

  it("recommends completing the profile when it exists but is below the completeness threshold", () => {
    const incomplete: ProfileSummary = { ...completeProfile, completenessPercentage: 30 };
    const actions = calculateDashboardActions(incomplete, [], []);
    expect(actions.some((a) => a.category === "PROFILE" && a.priority === "MEDIUM")).toBe(true);
    expect(actions.some((a) => a.message.includes("30%"))).toBe(true);
  });

  it("does not recommend profile actions once it is complete", () => {
    const actions = calculateDashboardActions(completeProfile, [{ id: "g1", description: "x", priority: null, status: "ACTIVE", targetDate: null }], [{ matchId: "m1", jobId: "j1", score: 80, recommendation: "STRONG_MATCH", computedAt: "2026-01-01T00:00:00.000Z" }]);
    expect(actions.some((a) => a.category === "PROFILE")).toBe(false);
  });

  it("recommends setting a career goal when there are none", () => {
    const actions = calculateDashboardActions(completeProfile, [], []);
    expect(actions.some((a) => a.category === "CAREER_GOALS")).toBe(true);
  });

  it("recommends exploring job matches only once a profile exists and there are no recommendations yet", () => {
    const withGoal = [{ id: "g1", description: "x", priority: null, status: "ACTIVE", targetDate: null }];
    const actions = calculateDashboardActions(completeProfile, withGoal, []);
    expect(actions.some((a) => a.category === "JOB_MATCHING")).toBe(true);
  });

  it("does not recommend exploring job matches when there is no profile yet (no false double-prompt)", () => {
    const actions = calculateDashboardActions(null, [], []);
    expect(actions.some((a) => a.category === "JOB_MATCHING")).toBe(false);
  });

  it("returns no actions when everything is in good shape", () => {
    const goal = [{ id: "g1", description: "x", priority: null, status: "ACTIVE", targetDate: null }];
    const rec = [{ matchId: "m1", jobId: "j1", score: 80, recommendation: "STRONG_MATCH", computedAt: "2026-01-01T00:00:00.000Z" }];
    expect(calculateDashboardActions(completeProfile, goal, rec)).toEqual([]);
  });

  it("sorts actions HIGH before MEDIUM before LOW", () => {
    const incomplete: ProfileSummary = { ...completeProfile, completenessPercentage: 10 };
    const actions = calculateDashboardActions(incomplete, [], []);
    const priorities = actions.map((a) => a.priority);
    const sorted = [...priorities].sort((a, b) => ({ HIGH: 0, MEDIUM: 1, LOW: 2 }[a] - { HIGH: 0, MEDIUM: 1, LOW: 2 }[b]));
    expect(priorities).toEqual(sorted);
  });

  describe("application actions", () => {
    const goal = [{ id: "g1", description: "x", priority: null, status: "ACTIVE", targetDate: null }];
    const rec = [{ matchId: "m1", jobId: "j1", score: 80, recommendation: "STRONG_MATCH", computedAt: "2026-01-01T00:00:00.000Z" }];
    const quiet: ApplicationSummary = {
      total: 3,
      active: 3,
      awaitingResponse: 3,
      interviewing: 0,
      openOffers: 0,
      rejected: 0,
      overdueDeadlines: 0,
      deadlinesDueSoon: 0,
      upcomingDeadlines: [],
    };

    it("adds nothing when no deadlines or offers need attention", () => {
      expect(calculateDashboardActions(completeProfile, goal, rec, quiet)).toEqual([]);
    });

    it("puts overdue deadlines first, ahead of even a missing profile", () => {
      const actions = calculateDashboardActions(null, [], [], { ...quiet, overdueDeadlines: 2 });
      expect(actions[0]).toEqual({ category: "APPLICATIONS", message: "You have 2 overdue application deadlines", priority: "HIGH" });
      expect(actions[1]).toMatchObject({ category: "PROFILE", priority: "HIGH" });
    });

    it("flags open offers as HIGH and deadlines due soon as MEDIUM, with correct plurals", () => {
      const actions = calculateDashboardActions(completeProfile, goal, rec, { ...quiet, openOffers: 1, deadlinesDueSoon: 1 });
      expect(actions).toEqual([
        { category: "APPLICATIONS", message: "1 offer awaiting your decision", priority: "HIGH" },
        { category: "APPLICATIONS", message: "1 application deadline due in the next 3 days", priority: "MEDIUM" },
      ]);
    });
  });

  it("is deterministic for identical input", () => {
    const goal = [{ id: "g1", description: "x", priority: null, status: "ACTIVE", targetDate: null }];
    expect(calculateDashboardActions(completeProfile, goal, [])).toEqual(
      calculateDashboardActions(completeProfile, goal, [])
    );
  });
});
