import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { json, renderRoute } from "../../test/render";
import type { EasyApplyPreparation } from "../../types/api";
import { EasyApplyRoute } from "./EasyApplyPage";

const prep = (): EasyApplyPreparation => ({
  job: {
    id: "job-b",
    title: "Data Platform Engineer",
    company: "Tidewater Analytics",
    location: "Amsterdam",
    employmentType: "full-time",
    requiredSkills: ["Python"],
    preferredSkills: [],
    minExperienceYears: 3,
    status: "ACTIVE",
    source: "dev-seed",
    version: 2,
    updatedAt: "2026-09-01T00:00:00.000Z",
    description: null,
    workArrangement: "ONSITE",
    questions: [],
  },
  existingApplication: null,
  alreadySubmitted: false,
  applicant: {
    name: { value: "Ada Rivera", source: "PROFILE" },
    email: { value: "ada@example.com", source: "PROFILE" },
    phone: { value: null, source: null },
    location: { value: "Lisbon, Portugal", source: "PROFILE" },
    links: {},
  },
  resumes: [
    {
      id: "r1",
      label: "Platform CV",
      fileName: "cv.pdf",
      fileType: "PDF",
      mimeType: "application/pdf",
      sizeBytes: 1000,
      sha256: "x",
      isPrimary: true,
      extractionStatus: "EXTRACTED",
      extraction: null,
      reviewStatus: "APPLIED",
      appliedToProfileAt: null,
      version: 2,
      createdAt: "2026-09-01T00:00:00.000Z",
      updatedAt: "2026-09-01T00:00:00.000Z",
      usedByCount: 0,
    },
  ],
  defaultResumeId: "r1",
  questions: [
    { key: "years_experience", label: "How many years of professional experience do you have?", type: "NUMBER", required: true, category: "EXPERIENCE", sensitive: false, reusable: true, answer: "10", source: "PROFILE", status: "KNOWN", savedAt: null },
    {
      key: "work_authorization:EU",
      label: "Are you legally authorized to work in the European Union?",
      type: "YES_NO",
      options: ["Yes", "No"],
      required: true,
      category: "ELIGIBILITY",
      sensitive: true,
      reusable: true,
      answer: null,
      source: null,
      status: "MISSING",
      savedAt: null,
    },
  ],
  match: { score: 78, recommendation: "MODERATE_MATCH" },
  readiness: { ready: false, blockers: [], known: 1, toConfirm: 0, toAnswer: 1 },
  channel: { key: "CAREEROS_CATALOG", developmentData: true },
});

describe("Easy Apply", () => {
  let posts: Array<{ url: string; body: Record<string, unknown> }>;
  let submitResponse: () => Response;

  beforeEach(() => {
    posts = [];
    submitResponse = () =>
      json(201, {
        data: {
          application: { id: "app-9", companyName: "Tidewater Analytics", jobTitle: "Data Platform Engineer", appliedAt: "2026-09-28T10:00:00.000Z", source: "CareerOS Easy Apply", jobPostingId: "job-b" },
          submission: { id: "s1", snapshot: { resume: { label: "Platform CV" }, answers: [{}, {}] } },
          replayed: false,
          savedAnswers: ["work_authorization:EU"],
        },
        meta: {},
      });
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url === "/api/v1/auth/refresh") return json(401, {});
        if (url === "/api/v1/jobs/job-b/apply" && init?.method === "POST") {
          posts.push({ url, body: JSON.parse(init.body as string) });
          return submitResponse();
        }
        if (url === "/api/v1/jobs/job-b/apply") return json(200, { data: prep(), meta: {} });
        return json(404, { error: { code: "NOT_FOUND", message: url } });
      })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const render = () => renderRoute(<EasyApplyRoute />, { path: "/app/jobs/:jobId/apply", url: "/app/jobs/job-b/apply" });

  it("asks only what's missing, requires confirming sensitive answers, and submits to exactly this job", async () => {
    render();
    await screen.findByRole("heading", { level: 1, name: /Apply to Data Platform Engineer/ });
    expect(screen.getByText("ID job-b")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Answer 1 question" }));
    // The known answer (years) isn't asked; the unknown one is.
    expect(screen.queryByLabelText(/years of professional experience/)).toBeNull();
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    // Sensitive answers are only remembered when the user opts in.
    const remember = screen.getByRole("checkbox", { name: /Remember for future applications/ });
    expect(remember).not.toBeChecked();
    await userEvent.click(remember);
    await userEvent.click(screen.getByRole("button", { name: "Review application" }));

    await screen.findByRole("heading", { name: "Final review" });
    const apply = screen.getByRole("button", { name: "Confirm & apply" });
    expect(apply).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox", { name: "I confirm this answer is accurate" }));
    expect(apply).toBeEnabled();
    await userEvent.click(apply);

    await screen.findByRole("heading", { name: "You applied to Tidewater Analytics." });
    expect(posts).toHaveLength(1);
    expect(posts[0]!.url).toBe("/api/v1/jobs/job-b/apply");
    expect(posts[0]!.body).toMatchObject({
      resumeId: "r1",
      answers: { years_experience: "10", "work_authorization:EU": "Yes" },
      confirmedSensitive: ["work_authorization:EU"],
      remember: ["work_authorization:EU"],
    });
    expect(String(posts[0]!.body.idempotencyKey).length).toBeGreaterThanOrEqual(8);
  });

  it("never shows success when the server refuses — and keeps the answers", async () => {
    submitResponse = () => json(422, { error: { code: "VALIDATION_ERROR", message: "1 required question is unanswered", details: { missing: ["work_authorization:EU"], needsConfirmation: [], problems: [] } } });
    render();
    await screen.findByRole("heading", { level: 1, name: /Apply to/ });
    await userEvent.click(screen.getByRole("button", { name: "Answer 1 question" }));
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(screen.getByRole("button", { name: "Review application" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "I confirm this answer is accurate" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm & apply" }));

    await waitFor(() => expect(screen.getByText(/Nothing was sent/)).toBeInTheDocument());
    expect(screen.queryByRole("heading", { name: /You applied/ })).toBeNull();
    // Sent back to the question the server flagged, with the answer still there.
    expect(screen.getByRole("radio", { name: "Yes" })).toBeChecked();
  });

  it("retries with the same request id, so a retry can't apply twice", async () => {
    let first = true;
    submitResponse = () => {
      if (first) {
        first = false;
        return json(503, { error: { code: "UNAVAILABLE", message: "down" } });
      }
      return json(201, { data: { application: { id: "app-9", companyName: "Tidewater Analytics", jobTitle: "Data Platform Engineer", appliedAt: null, source: "CareerOS Easy Apply" }, submission: { snapshot: { resume: { label: "x" }, answers: [] } }, replayed: false, savedAnswers: [] }, meta: {} });
    };
    render();
    await screen.findByRole("heading", { level: 1, name: /Apply to/ });
    await userEvent.click(screen.getByRole("button", { name: "Answer 1 question" }));
    await userEvent.click(screen.getByRole("radio", { name: "Yes" }));
    await userEvent.click(screen.getByRole("button", { name: "Review application" }));
    await userEvent.click(await screen.findByRole("checkbox", { name: "I confirm this answer is accurate" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm & apply" }));
    await screen.findByText(/Nothing was sent/);
    await userEvent.click(screen.getByRole("button", { name: "Confirm & apply" }));
    await screen.findByRole("heading", { name: /You applied/ });
    expect(posts).toHaveLength(2);
    expect(posts[0]!.body.idempotencyKey).toBe(posts[1]!.body.idempotencyKey);
  });
});
