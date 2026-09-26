import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type { Envelope, JobMatch, JobPosting, MatchSummary, PageMeta } from "../../types/api";

export function useJobs(params: { search?: string; page?: number; pageSize?: number }) {
  return useQuery({
    queryKey: ["jobs", params],
    queryFn: ({ signal }) => api.get<Envelope<JobPosting[], PageMeta>>("/api/v1/jobs", { signal, query: params }),
    placeholderData: keepPreviousData,
  });
}

export function useJob(jobId: string) {
  return useQuery({
    queryKey: ["jobs", "detail", jobId],
    queryFn: ({ signal }) => api.get<Envelope<JobPosting>>(`/api/v1/jobs/${jobId}`, { signal }).then((r) => r.data),
  });
}

export function useMatches(limit = 20) {
  return useQuery({
    queryKey: ["matches", limit],
    queryFn: ({ signal }) => api.get<Envelope<MatchSummary[]>>("/api/v1/matches", { signal, query: { limit } }).then((r) => r.data),
  });
}

/** Runs the deterministic matcher against the caller's own profile + memory (SRS-010). */
export function useRunMatch(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<Envelope<JobMatch>>(`/api/v1/jobs/${jobId}/match`).then((r) => r.data),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: ["matches"] }), qc.invalidateQueries({ queryKey: ["dashboard"] })]),
  });
}
