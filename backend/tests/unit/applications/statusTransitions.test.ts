import { describe, expect, it } from "vitest";
import {
  allowedNextStatuses,
  APPLICATION_STATUSES,
  canTransition,
  INITIAL_STATUSES,
  TERMINAL_STATUSES,
} from "../../../src/services/applications/statusTransitions";

describe("application status transitions", () => {
  it("covers every SRS-005 §5.1 lifecycle state", () => {
    expect(APPLICATION_STATUSES).toEqual([
      "PLANNED",
      "DRAFT",
      "APPLIED",
      "SCREENING",
      "INTERVIEWING",
      "OFFER",
      "ACCEPTED",
      "REJECTED",
      "WITHDRAWN",
      "ARCHIVED",
    ]);
  });

  it("allows the normal forward pipeline", () => {
    const path = ["PLANNED", "DRAFT", "APPLIED", "SCREENING", "INTERVIEWING", "OFFER", "ACCEPTED", "ARCHIVED"] as const;
    for (let i = 0; i < path.length - 1; i++) {
      expect(canTransition(path[i]!, path[i + 1]!, null)).toBe(true);
    }
  });

  it("allows skipping ahead (e.g. APPLIED straight to OFFER)", () => {
    expect(canTransition("APPLIED", "OFFER", null)).toBe(true);
    expect(canTransition("APPLIED", "INTERVIEWING", null)).toBe(true);
  });

  it("never lets a submitted application go back to PLANNED or DRAFT", () => {
    for (const from of ["APPLIED", "SCREENING", "INTERVIEWING", "OFFER"] as const) {
      expect(canTransition(from, "PLANNED", null)).toBe(false);
      expect(canTransition(from, "DRAFT", null)).toBe(false);
    }
  });

  it("does not allow rejecting an application that was never submitted", () => {
    expect(canTransition("PLANNED", "REJECTED", null)).toBe(false);
    expect(canTransition("DRAFT", "REJECTED", null)).toBe(false);
  });

  it("allows withdrawing from any live stage", () => {
    for (const from of ["PLANNED", "DRAFT", "APPLIED", "SCREENING", "INTERVIEWING", "OFFER"] as const) {
      expect(canTransition(from, "WITHDRAWN", null)).toBe(true);
    }
  });

  it("treats ACCEPTED, REJECTED and WITHDRAWN as outcomes that can only be archived", () => {
    for (const outcome of TERMINAL_STATUSES) {
      expect(allowedNextStatuses(outcome, null)).toEqual(["ARCHIVED"]);
    }
  });

  it("only restores an archived application to the status it was archived from", () => {
    expect(allowedNextStatuses("ARCHIVED", "REJECTED")).toEqual(["REJECTED"]);
    expect(canTransition("ARCHIVED", "INTERVIEWING", "REJECTED")).toBe(false);
    expect(canTransition("ARCHIVED", "REJECTED", "REJECTED")).toBe(true);
  });

  it("does not allow ARCHIVED as an initial status", () => {
    expect(INITIAL_STATUSES).not.toContain("ARCHIVED");
    expect(INITIAL_STATUSES).toHaveLength(9);
  });
});
