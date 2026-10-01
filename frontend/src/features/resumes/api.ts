import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type { Envelope, Resume, ResumeDetail, UserProfile } from "../../types/api";

const base = "/api/v1/resumes";

export const resumeKeys = {
  all: ["resumes"] as const,
  detail: (id: string) => ["resumes", id] as const,
};

/** Everything a resume change can affect: the profile it feeds and all the understanding built on it. */
function useInvalidateCareer() {
  const qc = useQueryClient();
  return () =>
    Promise.all(
      [resumeKeys.all, ["profile"], ["readiness"], ["recommendations"], ["next-actions"], ["agents"], ["dashboard"]].map((queryKey) =>
        qc.invalidateQueries({ queryKey })
      )
    );
}

export function useResumes() {
  return useQuery({
    queryKey: resumeKeys.all,
    queryFn: ({ signal }) => api.get<Envelope<Resume[]>>(base, { signal }).then((r) => r.data),
  });
}

export function useResume(id: string) {
  return useQuery({
    queryKey: resumeKeys.detail(id),
    queryFn: ({ signal }) => api.get<Envelope<ResumeDetail>>(`${base}/${id}`, { signal }).then((r) => r.data),
  });
}

export function useUploadResume() {
  const invalidate = useInvalidateCareer();
  return useMutation({
    mutationFn: ({ file, primary }: { file: File; primary?: boolean }) =>
      api.upload<Envelope<Resume>>(base, file, { query: { primary: primary ? "true" : undefined } }).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useUpdateResume() {
  const invalidate = useInvalidateCareer();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; version: number; label?: string; isPrimary?: true }) =>
      api.patch<Envelope<Resume>>(`${base}/${id}`, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useDeleteResume() {
  const invalidate = useInvalidateCareer();
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`${base}/${id}`),
    onSettled: invalidate,
  });
}

export interface ApplyResumeResult {
  profile: UserProfile;
  resume: Resume;
  added: Record<string, number>;
  updatedFields: string[];
}

export function useApplyResume(id: string) {
  const invalidate = useInvalidateCareer();
  return useMutation({
    mutationFn: (input: { version: number; profile: Record<string, unknown> }) =>
      api.post<Envelope<ApplyResumeResult>>(`${base}/${id}/apply-to-profile`, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}
