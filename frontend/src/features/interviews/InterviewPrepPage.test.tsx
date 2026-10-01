import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { json, renderRoute } from "../../test/render";
import type { PracticeAttempt, PrepDetail } from "../../types/api";
import { InterviewPrepRoute } from "./InterviewPrepPage";

const q = (id: string, topicKey: string, text: string, attempts = 0) => ({ id, topicKey, text, source: "SYSTEM" as const, hint: null, hidden: false, position: 0, attempts, latestConfidence: null });

const detail = (): PrepDetail => ({
  prep: {
    id: "p1",
    applicationId: null,
    jobPostingId: null,
    company: "Halcyon",
    role: "Platform Engineer",
    interviewType: "BEHAVIORAL",
    interviewAt: null,
    notes: null,
    status: "ACTIVE",
    topics: [],
    version: 1,
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
  },
  topics: [
    { key: "behavioral", kind: "BEHAVIORAL", title: "Behavioural stories (STAR)", reason: "Prepare stories.", source: "INTERVIEW_TYPE", questions: 2, practised: 0, bestConfidence: null },
    { key: "company", kind: "COMPANY", title: "Why Halcyon", reason: "Always asked.", source: "COMPANY", questions: 1, practised: 0, bestConfidence: null },
  ],
  questions: [q("q1", "behavioral", "Tell me about yourself."), q("q2", "behavioral", "Tell me about a mistake."), q("q3", "company", "Why Halcyon?")],
  attempts: [],
  mocks: [],
  readiness: { score: 0, met: 0, total: 2, checks: [{ key: "mock", label: "A full mock interview", met: false, why: "x", detail: null, fixPath: "#mock" }, { key: "date", label: "Interview date set", met: false, why: "y", detail: null, fixPath: "#details" }] },
  application: null,
});

const attempt = (overrides: Partial<PracticeAttempt> = {}): PracticeAttempt => ({
  id: "a1",
  questionId: "q1",
  mockId: null,
  answer: "I led a migration.",
  durationSeconds: 5,
  confidence: null,
  feedback: { method: "structure-check-v1", words: 4, estimatedSeconds: 2, checks: [{ key: "star", label: "STAR structure", status: "IMPROVE", detail: "Couldn't find the result." }] },
  createdAt: "2026-09-02T00:00:00.000Z",
  ...overrides,
});

describe("Interview preparation workspace", () => {
  let calls: Array<{ method: string; url: string; body: unknown }>;
  beforeEach(() => {
    calls = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        const method = init?.method ?? "GET";
        calls.push({ method, url, body: init?.body ? JSON.parse(init.body as string) : null });
        if (url === "/api/v1/auth/refresh") return json(401, {});
        if (url === "/api/v1/interview-preps/p1" && method === "GET") return json(200, { data: detail(), meta: {} });
        if (url.endsWith("/attempts") && method === "POST") return json(201, { data: attempt(), meta: {} });
        if (url.includes("/attempts/a1") && method === "PATCH") return json(200, { data: attempt({ confidence: 4 }), meta: {} });
        if (url.endsWith("/mocks") && method === "POST") {
          return json(201, { data: { mock: { id: "m1", questionIds: ["q1", "q3", "q2"], secondsPerQuestion: 120, status: "IN_PROGRESS", startedAt: "2026-09-02T00:00:00.000Z", completedAt: null, answered: 0 }, questions: [q("q1", "behavioral", "Tell me about yourself."), q("q3", "company", "Why Halcyon?"), q("q2", "behavioral", "Tell me about a mistake.")] }, meta: {} });
        }
        if (url.endsWith("/mocks/m1/complete")) return json(200, { data: { id: "m1", questionIds: ["q1", "q3", "q2"], secondsPerQuestion: 120, status: "COMPLETED", startedAt: "", completedAt: "", answered: 1 }, meta: {} });
        return json(404, { error: { code: "NOT_FOUND", message: url } });
      })
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const render = () => renderRoute(<InterviewPrepRoute />, { path: "/app/interviews/:prepId", url: "/app/interviews/p1" });

  it("practises a question: structure check, honest about its limits, then the user's own rating", async () => {
    render();
    await screen.findByRole("heading", { level: 1, name: "Platform Engineer" });
    await userEvent.click(screen.getByRole("button", { name: /^Tell me about yourself/ }));
    const check = screen.getByRole("button", { name: "Check my answer" });
    expect(check).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Your answer"), "I led a migration.");
    await userEvent.click(check);
    await screen.findByText(/Couldn't find the result/);
    expect(screen.getByText(/can't tell whether your answer is right/)).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST" && c.url.endsWith("/questions/q1/attempts"))!.body).toMatchObject({ answer: "I led a migration." });
    await userEvent.click(screen.getByRole("radio", { name: /4 Good/ }));
    expect(calls.find((c) => c.method === "PATCH")!.body).toEqual({ confidence: 4 });
  });

  it("filters the practice list by topic", async () => {
    render();
    await screen.findByRole("heading", { level: 1, name: "Platform Engineer" });
    await userEvent.click(screen.getByRole("button", { name: /^Why Halcyon: 0 of 1 practised/ }));
    expect(screen.queryByRole("button", { name: /^Tell me about yourself/ })).toBeNull();
    expect(screen.getByRole("button", { name: /^Why Halcyon\?/ })).toBeInTheDocument();
  });

  it("runs a mock interview that says it's simulated, and finishes it", async () => {
    render();
    await screen.findByRole("heading", { level: 1, name: "Platform Engineer" });
    await userEvent.click(screen.getByRole("button", { name: "Run a mock interview" }));
    expect(screen.getByText(/Simulated interview — no employer or recruiter is involved/)).toBeInTheDocument();
    await userEvent.selectOptions(screen.getByLabelText("Questions"), "3");
    await userEvent.click(screen.getByRole("button", { name: "Start the mock interview" }));
    const region = await screen.findByRole("region", { name: "Mock interview" });
    expect(within(region).getByText(/question 1 of 3/)).toBeInTheDocument();
    await userEvent.type(within(region).getByLabelText("Your answer"), "I led a migration.");
    await userEvent.click(within(region).getByRole("button", { name: "Next question" }));
    expect(calls.find((c) => c.method === "POST" && c.url.endsWith("/attempts"))!.body).toMatchObject({ mockId: "m1" });
    await userEvent.click(screen.getByRole("button", { name: "Skip" }));
    await userEvent.click(screen.getByRole("button", { name: "Skip" }));
    await screen.findByText("1 of 3 questions answered.");
  });
});
