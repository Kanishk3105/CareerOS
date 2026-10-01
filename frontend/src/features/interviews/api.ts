import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type { Envelope, MockInterview, PracticeAttempt, PrepDetail, PrepQuestion, PrepSummary } from "../../types/api";

const base = "/api/v1/interview-preps";

export function useInterviewPreps() {
  return useQuery({
    queryKey: ["interviews"],
    queryFn: ({ signal }) => api.get<Envelope<PrepSummary[]>>(base, { signal }).then((r) => r.data),
  });
}

export function useInterviewPrep(id: string) {
  return useQuery({
    queryKey: ["interviews", id],
    queryFn: ({ signal }) => api.get<Envelope<PrepDetail>>(`${base}/${id}`, { signal }).then((r) => r.data),
  });
}

/** Preparation affects the list, Control (next actions, interviews) and the activity trail. */
function useInvalidate() {
  const qc = useQueryClient();
  return () => Promise.all([["interviews"], ["dashboard"], ["next-actions"], ["activity"]].map((queryKey) => qc.invalidateQueries({ queryKey })));
}

export function useCreatePrep() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => api.post<Envelope<PrepDetail>>(base, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useUpdatePrep(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => api.patch<Envelope<PrepDetail>>(`${base}/${id}`, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useDeletePrep(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: () => api.delete<void>(`${base}/${id}`),
    onSettled: invalidate,
  });
}

export function useAddQuestion(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: { text: string; topicKey?: string }) => api.post<Envelope<PrepQuestion>>(`${base}/${id}/questions`, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useHideQuestion(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ questionId, hidden }: { questionId: string; hidden: boolean }) => api.patch<Envelope<PrepQuestion>>(`${base}/${id}/questions/${questionId}`, { hidden }).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function usePractise(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ questionId, ...input }: { questionId: string; answer: string; durationSeconds?: number; confidence?: number; mockId?: string }) =>
      api.post<Envelope<PracticeAttempt>>(`${base}/${id}/questions/${questionId}/attempts`, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useRateAttempt(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ attemptId, confidence }: { attemptId: string; confidence: number }) => api.patch<Envelope<PracticeAttempt>>(`${base}/${id}/attempts/${attemptId}`, { confidence }).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useStartMock(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: { questionCount: number; secondsPerQuestion: number }) =>
      api.post<Envelope<{ mock: MockInterview; questions: PrepQuestion[] }>>(`${base}/${id}/mocks`, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useCompleteMock(id: string) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (mockId: string) => api.post<Envelope<MockInterview>>(`${base}/${id}/mocks/${mockId}/complete`).then((r) => r.data),
    onSettled: invalidate,
  });
}

export const TYPE_LABEL: Record<string, string> = {
  BEHAVIORAL: "Behavioural",
  TECHNICAL: "Technical",
  CODING: "Coding",
  SYSTEM_DESIGN: "System design",
  SCREENING: "Screening / HR",
  MANAGERIAL: "Managerial",
  MIXED: "Mixed",
};

export const SOURCE_LABEL: Record<string, string> = {
  JOB_POSTING: "From the posting",
  PROFILE: "From your profile",
  INTERVIEW_TYPE: "Interview type",
  COMPANY: "Company",
  SYSTEM: "CareerOS question bank",
  USER: "You added it",
};

/** "in 3 days", "tomorrow", "today", "2 days ago" — whole calendar days. */
export function countdown(iso: string | null, now = new Date()): string | null {
  if (!iso) return null;
  const day = 86_400_000;
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(new Date(iso)) - start(now)) / day);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

/** ISO → value for <input type="datetime-local"> in the viewer's timezone. */
export function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}
