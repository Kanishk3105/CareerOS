import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type { Agent, AgentApproval, AgentRun, Envelope, JobQuestion, NextAction, Readiness, Recommendations, SavedAnswer } from "../../types/api";

export function useReadiness() {
  return useQuery({
    queryKey: ["readiness"],
    queryFn: ({ signal }) => api.get<Envelope<{ profile: Readiness; application: Readiness }>>("/api/v1/readiness", { signal }).then((r) => r.data),
  });
}

/** `data` is null (with profileMissing) until the user has a profile to recommend from. */
export function useRecommendations() {
  return useQuery({
    queryKey: ["recommendations"],
    queryFn: ({ signal }) => api.get<Envelope<Recommendations | null, { profileMissing: boolean }>>("/api/v1/recommendations", { signal }),
  });
}

export function useNextActions() {
  return useQuery({
    queryKey: ["next-actions"],
    queryFn: ({ signal }) => api.get<Envelope<NextAction[]>>("/api/v1/next-actions", { signal }).then((r) => r.data),
  });
}

/** Saved answers plus the shared questions that can be answered ahead of time. */
export function useAnswers() {
  return useQuery({
    queryKey: ["answers"],
    queryFn: ({ signal }) => api.get<Envelope<{ answers: SavedAnswer[]; questions: JobQuestion[] }>>("/api/v1/answers", { signal }).then((r) => r.data),
  });
}

function useInvalidate(keys: string[][]) {
  const qc = useQueryClient();
  return () => Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })));
}

export function useSaveAnswer() {
  const invalidate = useInvalidate([["answers"], ["readiness"], ["next-actions"], ["easy-apply"]]);
  return useMutation({
    mutationFn: ({ key, answer }: { key: string; answer: string }) =>
      api.put<Envelope<SavedAnswer>>(`/api/v1/answers/${encodeURIComponent(key)}`, { answer }).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useDeleteAnswer() {
  const invalidate = useInvalidate([["answers"], ["readiness"], ["next-actions"], ["easy-apply"]]);
  return useMutation({
    mutationFn: (key: string) => api.delete<void>(`/api/v1/answers/${encodeURIComponent(key)}`),
    onSettled: invalidate,
  });
}

// --- Agents ---
export function useAgents() {
  return useQuery({
    queryKey: ["agents"],
    queryFn: ({ signal }) => api.get<Envelope<Agent[]>>("/api/v1/agents", { signal }).then((r) => r.data),
  });
}

export function useAgentRuns(limit = 20) {
  return useQuery({
    queryKey: ["agents", "runs", limit],
    queryFn: ({ signal }) => api.get<Envelope<AgentRun[]>>("/api/v1/agents/runs", { signal, query: { limit } }).then((r) => r.data),
  });
}

export function useApprovals(status: "PENDING" | "ALL" = "PENDING") {
  return useQuery({
    queryKey: ["approvals", status],
    queryFn: ({ signal }) => api.get<Envelope<AgentApproval[]>>("/api/v1/approvals", { signal, query: { status } }).then((r) => r.data),
  });
}

const AGENT_EFFECTS = [["agents"], ["approvals"], ["recommendations"], ["next-actions"], ["readiness"], ["activity"]];

export function useRunAgent() {
  const invalidate = useInvalidate(AGENT_EFFECTS);
  return useMutation({
    mutationFn: (key: string) => api.post<Envelope<AgentRun>>(`/api/v1/agents/${key}/run`).then((r) => r.data),
    onSettled: invalidate,
  });
}

/** Lets agents catch up on anything that changed; only runs the ones that are due. */
export function useRefreshAgents() {
  const invalidate = useInvalidate(AGENT_EFFECTS);
  return useMutation({
    mutationFn: () => api.post<Envelope<AgentRun[]>>("/api/v1/agents/refresh").then((r) => r.data),
    onSuccess: (runs) => (runs.length ? invalidate() : undefined),
  });
}

export function useDecideApproval() {
  const invalidate = useInvalidate([...AGENT_EFFECTS, ["applications"], ["dashboard"]]);
  return useMutation({
    mutationFn: ({ id, decision }: { id: string; decision: "approve" | "reject" }) =>
      api.post<Envelope<AgentApproval>>(`/api/v1/approvals/${id}/${decision}`).then((r) => r.data),
    onSettled: invalidate,
  });
}
