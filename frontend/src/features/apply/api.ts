import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type { ApplicationSubmission, EasyApplyPreparation, Envelope, SubmitResult } from "../../types/api";

export function useEasyApply(jobId: string) {
  return useQuery({
    queryKey: ["easy-apply", jobId],
    queryFn: ({ signal }) => api.get<Envelope<EasyApplyPreparation>>(`/api/v1/jobs/${jobId}/apply`, { signal }).then((r) => r.data),
    // What was prepared must reflect the profile now, not a cached copy.
    staleTime: 0,
  });
}

export interface SubmitInput {
  resumeId: string;
  answers: Record<string, string>;
  remember: string[];
  confirmedSensitive: string[];
  idempotencyKey: string;
}

/**
 * Submits to the job in the URL. The same idempotency key is reused for
 * retries of one attempt, so a network retry can never apply twice.
 */
export function useSubmitApplication(jobId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: SubmitInput) => api.post<Envelope<SubmitResult>>(`/api/v1/jobs/${jobId}/apply`, input, { timeoutMs: 30_000 }).then((r) => r.data),
    onSettled: () =>
      Promise.all(
        [["easy-apply", jobId], ["applications"], ["dashboard"], ["recommendations"], ["next-actions"], ["answers"], ["resumes"], ["readiness"], ["agents"], ["activity"]].map((queryKey) =>
          qc.invalidateQueries({ queryKey })
        )
      ),
  });
}

export function useSubmissions(applicationId: string) {
  return useQuery({
    queryKey: ["applications", "submissions", applicationId],
    queryFn: ({ signal }) => api.get<Envelope<ApplicationSubmission[]>>(`/api/v1/applications/${applicationId}/submissions`, { signal }).then((r) => r.data),
  });
}

export function newAttemptKey(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `k${Date.now()}${Math.random().toString(36).slice(2)}`;
}
