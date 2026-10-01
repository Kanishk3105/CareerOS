import { describe, expect, it } from "vitest";
import {
  validateActivity,
  validateChangeStatus,
  validateCreateApplication,
  validateCreateDeadline,
  validateUpdateApplication,
  validateUpdateDeadline,
} from "../../../src/services/applications/validation";
import { APPLICATION_STATUSES } from "../../../src/services/applications/statusTransitions";

const NOW = new Date("2026-06-15T12:00:00.000Z");

describe("validateCreateApplication", () => {
  it("accepts a minimal manual application and trims text", () => {
    const { problems, value } = validateCreateApplication({ companyName: "  Acme  ", jobTitle: "Engineer" }, NOW);
    expect(problems).toEqual([]);
    expect(value.fields.companyName).toBe("Acme");
    expect(value.allowDuplicate).toBe(false);
  });

  it("rejects a non-object body", () => {
    expect(validateCreateApplication([], NOW).problems).toContain("Request body must be a JSON object");
    expect(validateCreateApplication("x", NOW).problems).toContain("Request body must be a JSON object");
  });

  it("rejects unknown fields instead of silently ignoring them", () => {
    const { problems } = validateCreateApplication({ companyName: "Acme", userId: "someone-else" }, NOW);
    expect(problems).toContain("Unknown field: userId");
  });

  it("rejects wrong types rather than coercing them", () => {
    const { problems } = validateCreateApplication({ companyName: { $ne: null }, tags: "backend" }, NOW);
    expect(problems).toContain("companyName must be a string");
    expect(problems).toContain("tags must be an array of strings");
  });

  it("enforces enum values", () => {
    const { problems } = validateCreateApplication(
      { companyName: "Acme", priority: "CRITICAL", workArrangement: "MOON", employmentType: "GIG" },
      NOW
    );
    expect(problems.some((p) => p.startsWith("priority must be one of"))).toBe(true);
    expect(problems.some((p) => p.startsWith("workArrangement must be one of"))).toBe(true);
    expect(problems.some((p) => p.startsWith("employmentType must be one of"))).toBe(true);
  });

  it("does not accept ARCHIVED as an initial status", () => {
    const { problems } = validateCreateApplication({ companyName: "Acme", status: "ARCHIVED" }, NOW);
    expect(problems.some((p) => p.startsWith("status must be one of"))).toBe(true);
  });

  it("only accepts http(s) URLs", () => {
    const { problems } = validateCreateApplication({ companyName: "Acme", jobUrl: "javascript:alert(1)" }, NOW);
    expect(problems).toContain("jobUrl must use http or https");
    expect(validateCreateApplication({ companyName: "Acme", jobUrl: "not a url" }, NOW).problems).toContain(
      "jobUrl must be a valid URL"
    );
  });

  it("caps very large job descriptions", () => {
    const { problems } = validateCreateApplication({ companyName: "Acme", jobDescription: "x".repeat(50_001) }, NOW);
    expect(problems).toContain("jobDescription must be at most 50000 characters");
  });

  it("validates salary ranges and normalizes currency", () => {
    expect(validateCreateApplication({ companyName: "A", salary: { min: 200, max: 100 } }, NOW).problems).toContain(
      "salary.min cannot exceed salary.max"
    );
    expect(validateCreateApplication({ companyName: "A", salary: { min: -1 } }, NOW).problems).toContain(
      "salary.min must be a non-negative number"
    );
    const ok = validateCreateApplication({ companyName: "A", salary: { min: 100, max: 200, currency: "usd" } }, NOW);
    expect(ok.problems).toEqual([]);
    expect(ok.value.fields.salary).toEqual({ min: 100, max: 200, currency: "USD" });
  });

  it("de-duplicates tags case-insensitively, keeping the first spelling", () => {
    const { value } = validateCreateApplication({ companyName: "A", tags: ["Backend", "backend", " Remote "] }, NOW);
    expect(value.fields.tags).toEqual(["Backend", "Remote"]);
  });

  it("limits the number of tags", () => {
    const tags = Array.from({ length: 21 }, (_, i) => `tag-${i}`);
    expect(validateCreateApplication({ companyName: "A", tags }, NOW).problems).toContain("at most 20 tags are allowed");
  });

  it("requires a name on every contact and validates contact emails", () => {
    const { problems } = validateCreateApplication(
      { companyName: "A", contacts: [{ role: "Recruiter" }, { name: "Sam", email: "not-an-email" }] },
      NOW
    );
    expect(problems).toContain("contacts[0].name is required");
    expect(problems).toContain("contacts[1].email must be a valid email address");
  });

  it("requires document references to point somewhere", () => {
    const { problems } = validateCreateApplication({ companyName: "A", documents: [{ type: "RESUME" }] }, NOW);
    expect(problems).toContain("documents[0] must include a referenceId or a url");
    const ok = validateCreateApplication(
      { companyName: "A", documents: [{ type: "RESUME", referenceId: "resume-1", versionId: "v3" }] },
      NOW
    );
    expect(ok.problems).toEqual([]);
    expect(ok.value.fields.documents![0]).toMatchObject({ type: "RESUME", referenceId: "resume-1", versionId: "v3" });
  });

  it("rejects submission dates in the future (beyond timezone tolerance)", () => {
    expect(validateCreateApplication({ companyName: "A", appliedAt: "2026-06-20" }, NOW).problems).toContain(
      "appliedAt cannot be in the future"
    );
    // Tomorrow's date is tolerated: the user may be ahead of UTC.
    expect(validateCreateApplication({ companyName: "A", appliedAt: "2026-06-16" }, NOW).problems).toEqual([]);
  });

  it("accepts jobPostingId and matchId together (the use case checks they agree)", () => {
    const { problems, value } = validateCreateApplication({ jobPostingId: "job-1", matchId: "m-1" }, NOW);
    expect(problems).toEqual([]);
    expect(value).toMatchObject({ jobPostingId: "job-1", matchId: "m-1" });
  });
});

describe("validateUpdateApplication", () => {
  it("points callers to the status endpoint when they try to PATCH status", () => {
    const { problems } = validateUpdateApplication({ status: "OFFER" }, NOW);
    expect(problems[0]).toMatch(/use POST \/api\/v1\/applications\/\{applicationId\}\/status/);
  });

  it("requires at least one field", () => {
    expect(validateUpdateApplication({}, NOW).problems).toContain("At least one field must be provided to update");
    expect(validateUpdateApplication({ version: 2 }, NOW).problems).toContain("At least one field must be provided to update");
  });

  it("treats null as 'clear this field'", () => {
    const { problems, value } = validateUpdateApplication({ notes: null }, NOW);
    expect(problems).toEqual([]);
    expect(value.fields).toEqual({ notes: null });
  });

  it("does not allow clearing priority", () => {
    expect(validateUpdateApplication({ priority: null }, NOW).problems.some((p) => p.startsWith("priority must be"))).toBe(true);
  });

  it("validates version", () => {
    expect(validateUpdateApplication({ notes: "x", version: 0 }, NOW).problems).toContain("version must be a positive integer");
  });
});

describe("validateChangeStatus", () => {
  it("requires a known status", () => {
    expect(validateChangeStatus({}, APPLICATION_STATUSES, NOW).problems).toContain("status is required");
    expect(
      validateChangeStatus({ status: "HIRED" }, APPLICATION_STATUSES, NOW).problems.some((p) => p.startsWith("status must be one of"))
    ).toBe(true);
  });
});

describe("validateActivity", () => {
  it("requires a known activity type", () => {
    expect(validateActivity({}, NOW).problems).toContain("type is required");
    expect(validateActivity({ type: "PARTY" }, NOW).problems.some((p) => p.startsWith("type must be one of"))).toBe(true);
  });

  it("normalizes occurredAt to UTC ISO", () => {
    const { value } = validateActivity({ type: "PHONE_SCREEN", occurredAt: "2026-06-10" }, NOW);
    expect(value.occurredAt).toBe("2026-06-10T00:00:00.000Z");
  });
});

describe("deadline validation", () => {
  it("requires type and dueAt on create, and allows past due dates", () => {
    expect(validateCreateDeadline({}).problems).toEqual(expect.arrayContaining(["type is required", "dueAt is required"]));
    expect(validateCreateDeadline({ type: "FOLLOW_UP", dueAt: "2020-01-01" }).problems).toEqual([]);
  });

  it("refuses to clear dueAt and requires a boolean for completed", () => {
    expect(validateUpdateDeadline({ dueAt: null }).problems).toContain("dueAt cannot be cleared");
    expect(validateUpdateDeadline({ completed: "yes" }).problems).toContain("completed must be a boolean");
  });
});
