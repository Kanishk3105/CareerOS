import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { json, renderRoute } from "../../test/render";
import type { JobMatch, JobPosting } from "../../types/api";
import { JobDetailRoute } from "./JobDetailPage";

const job = (id: string, title: string, company: string): JobPosting => ({
  id,
  title,
  company,
  location: "Remote",
  employmentType: "full-time",
  requiredSkills: ["Go"],
  preferredSkills: [],
  minExperienceYears: null,
  status: "ACTIVE",
  source: "seed",
  version: 1,
  updatedAt: "2026-09-01T00:00:00.000Z",
  description: null,
  workArrangement: null,
  questions: [],
});

const match = (id: string, jobId: string, score: number): JobMatch => ({
  id,
  userId: "u",
  jobId,
  score,
  matchedRequirements: [{ skill: "go", kind: "REQUIRED" }],
  missingRequirements: [],
  risks: [],
  recommendation: "STRONG_MATCH",
  confidence: "HIGH",
  provenance: { algorithmVersion: "job-matching-v1", computedAt: "2026-09-01T00:00:00.000Z", profileVersion: 1, jobVersion: 1 },
  createdAt: "2026-09-01T00:00:00.000Z",
});

const JOBS: Record<string, JobPosting> = {
  "job-a": job("job-a", "Staff Platform Engineer", "Halcyon Grid"),
  "job-b": job("job-b", "Data Platform Engineer", "Tidewater Analytics"),
};
const MATCHES: Record<string, JobMatch> = { "job-a": match("match-a", "job-a", 81), "job-b": match("match-b", "job-b", 64) };

describe("JobDetailRoute", () => {
  let fetchMock: ReturnType<typeof vi.fn>;
  let created: Array<Record<string, unknown>>;

  beforeEach(() => {
    created = [];
    fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      const path = url.split("?")[0] ?? url;
      if (path === "/api/v1/auth/refresh") return json(401, {});
      if (path === "/api/v1/matches") return json(200, { data: [], meta: {} });
      const matchRun = /^\/api\/v1\/jobs\/([^/]+)\/match$/.exec(path);
      if (matchRun) return json(201, { data: MATCHES[matchRun[1]!], meta: {} });
      const detail = /^\/api\/v1\/jobs\/([^/]+)$/.exec(path);
      if (detail) return json(200, { data: JOBS[detail[1]!], meta: {} });
      if (path === "/api/v1/applications" && init?.method === "POST") {
        const body = JSON.parse(init.body as string);
        created.push(body);
        return json(201, { data: { id: `app-for-${body.jobPostingId}` }, meta: {} });
      }
      return json(404, { error: { code: "NOT_FOUND", message: path } });
    });
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("never carries job A's match onto job B (regression: Track applied to the previous job)", async () => {
    const { router } = renderRoute(<JobDetailRoute />, {
      path: "/app/jobs/:jobId",
      url: "/app/jobs/job-a",
      extraRoutes: [{ path: "/app/applications/:id", element: <p>application</p> }],
    });

    await screen.findByRole("heading", { level: 1, name: "Staff Platform Engineer" });
    await userEvent.click(screen.getByRole("button", { name: "Match me to this role" }));
    await screen.findByRole("img", { name: /Match score 81/ });

    // Client-side navigation to another posting reuses the route element.
    await act(() => router.navigate("/app/jobs/job-b"));
    await screen.findByRole("heading", { level: 1, name: "Data Platform Engineer" });
    expect(screen.queryByRole("img", { name: /Match score/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Save for later" })).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Match me to this role" }));
    await screen.findByRole("img", { name: /Match score 64/ });
    await userEvent.click(screen.getByRole("button", { name: "Save for later" }));

    await waitFor(() => expect(router.state.location.pathname).toBe("/app/applications/app-for-job-b"));
    expect(created).toEqual([{ jobPostingId: "job-b", matchId: "match-b" }]);
  });
});
