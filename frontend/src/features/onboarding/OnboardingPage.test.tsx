import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import { json, renderRoute } from "../../test/render";
import type { Readiness, UserProfile } from "../../types/api";
import { ReadinessMeter } from "../insights/components";
import { OnboardingPage } from "./OnboardingPage";

const profile = (overrides: Partial<UserProfile> = {}): UserProfile => ({
  id: "p",
  userId: "u",
  displayName: "Ada Rivera",
  professionalSummary: null,
  currentRole: "Platform Engineer",
  employmentStatus: null,
  industry: null,
  seniority: null,
  yearsOfExperience: 10,
  location: { country: "Portugal", state: null, city: "Lisbon" },
  timezone: null,
  skills: ["Go", "Kubernetes", "SQL", "Python", "AWS"].map((name) => ({ name, category: null, proficiency: null, verified: false })),
  education: [],
  experience: [],
  certifications: [],
  careerGoals: [],
  preferences: { targetRoles: [], targetIndustries: [], preferredLocations: [], workArrangement: null, employmentTypes: [], salaryPreference: null, relocationPreference: false },
  contact: { email: null, phone: "+351 912 345 678" },
  links: { linkedin: null, github: null, portfolio: null, website: null },
  projects: [],
  achievements: [],
  interests: [],
  status: "COMPLETE",
  version: 3,
  createdAt: "2026-09-01T00:00:00.000Z",
  updatedAt: "2026-09-01T00:00:00.000Z",
  ...overrides,
});

describe("Onboarding", () => {
  let saved: Array<Record<string, unknown>>;
  beforeEach(() => {
    saved = [];
    localStorage.clear();
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const path = url.split("?")[0];
        if (path === "/api/v1/auth/refresh") return json(401, {});
        if (path === "/api/v1/profile" && init?.method === "PATCH") {
          saved.push(JSON.parse(init.body as string));
          return json(200, { data: profile(), meta: {} });
        }
        if (path === "/api/v1/profile") return json(200, { data: profile(), meta: { completeness: { percentage: 80, missingSections: [] } } });
        if (path === "/api/v1/resumes") return json(200, { data: [{ id: "r1", reviewStatus: "APPLIED", extractionStatus: "EXTRACTED", label: "CV" }], meta: {} });
        if (path === "/api/v1/readiness") return json(200, { data: { profile: { score: 50, met: 5, total: 10, checks: [] }, application: { score: 50, met: 3, total: 7, checks: [] } }, meta: {} });
        return json(404, { error: { code: "NOT_FOUND", message: path } });
      })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  it("asks only for what the profile doesn't have, and saves it to the profile", async () => {
    renderRoute(<OnboardingPage />, { path: "/app/welcome" });
    await screen.findByRole("heading", { level: 1, name: "Just what CareerOS doesn't know yet." });
    // Known: name, phone, location, years, skills.
    for (const label of [/Your name/, /^Phone/, /^City/, /Years of professional experience/, /Your main skills/]) {
      expect(screen.queryByLabelText(label)).toBeNull();
    }
    await userEvent.type(screen.getByLabelText(/Which roles are you aiming for/), "Platform Engineer, SRE");
    await userEvent.selectOptions(screen.getByLabelText(/How do you want to work/), "REMOTE");
    await userEvent.click(screen.getByRole("button", { name: "Save and continue" }));
    await screen.findByRole("heading", { level: 1, name: "CareerOS knows enough to help." });
    expect(saved).toEqual([{ preferences: { targetRoles: ["Platform Engineer", "SRE"], workArrangement: "REMOTE" } }]);
  });
});

describe("ReadinessMeter", () => {
  const readiness: Readiness = {
    score: 67,
    met: 2,
    total: 3,
    checks: [
      { key: "a", label: "Name", met: true, why: "", detail: "Ada", fixPath: "/app/profile" },
      { key: "b", label: "Phone", met: false, why: "Most forms require one.", detail: null, fixPath: "/app/profile#contact" },
      { key: "c", label: "Resume", met: true, why: "", detail: "CV", fixPath: "/app/profile#resume" },
    ],
  };

  it("shows the count of real checks and links each missing one to where it's fixed", () => {
    render(
      <MemoryRouter>
        <ReadinessMeter readiness={readiness} label="Ready to apply" />
      </MemoryRouter>
    );
    expect(screen.getByRole("list", { name: "Ready to apply: 2 of 3 checks met" })).toBeInTheDocument();
    expect(screen.queryByText(/%/)).toBeNull();
    expect(screen.getByText("Most forms require one.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Add →" })).toHaveAttribute("href", "/app/profile#contact");
  });
});
