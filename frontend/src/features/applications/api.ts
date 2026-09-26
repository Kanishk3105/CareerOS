import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type {
  ApplicationAnalytics,
  ApplicationDeadline,
  ApplicationDetail,
  ApplicationStatus,
  Envelope,
  JobApplication,
  PageMeta,
} from "../../types/api";

const base = "/api/v1/applications";

export interface ApplicationListParams {
  search?: string;
  status?: string;
  priority?: string;
  sort?: string;
  order?: string;
  page?: number;
  pageSize?: number;
  includeArchived?: boolean;
}

export const applicationKeys = {
  all: ["applications"] as const,
  list: (params: ApplicationListParams) => ["applications", "list", params] as const,
  detail: (id: string) => ["applications", "detail", id] as const,
  analytics: ["applications", "analytics"] as const,
};

export function useApplications(params: ApplicationListParams) {
  return useQuery({
    queryKey: applicationKeys.list(params),
    queryFn: ({ signal }) =>
      api.get<Envelope<JobApplication[], PageMeta>>(base, {
        signal,
        query: { ...params, includeArchived: params.includeArchived ? "true" : undefined },
      }),
    // Keep the previous page on screen while the next one loads: no layout jump on filter changes.
    placeholderData: keepPreviousData,
  });
}

export function useApplication(id: string) {
  return useQuery({
    queryKey: applicationKeys.detail(id),
    queryFn: ({ signal }) => api.get<Envelope<ApplicationDetail>>(`${base}/${id}`, { signal }).then((r) => r.data),
  });
}

export function useApplicationAnalytics() {
  return useQuery({
    queryKey: applicationKeys.analytics,
    queryFn: ({ signal }) => api.get<Envelope<ApplicationAnalytics>>(`${base}/analytics`, { signal }).then((r) => r.data),
  });
}

/**
 * Every application write can change lists, analytics, and the
 * dashboard summary, so all of them are invalidated together — on
 * failure too, so a 409 (changed elsewhere) immediately shows the
 * latest version. Writes are not optimistic: status changes are
 * validated server-side and a wrong guess would mislead (ARCH-002 §27).
 */
function useInvalidateApplications() {
  const qc = useQueryClient();
  return () => Promise.all([qc.invalidateQueries({ queryKey: applicationKeys.all }), qc.invalidateQueries({ queryKey: ["dashboard"] })]);
}

export function useCreateApplication() {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => api.post<Envelope<JobApplication>>(base, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useUpdateApplication(id: string) {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) => api.patch<Envelope<JobApplication>>(`${base}/${id}`, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useChangeStatus(id: string) {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: (input: { status: ApplicationStatus; note?: string; version: number }) =>
      api.post<Envelope<JobApplication>>(`${base}/${id}/status`, input).then((r) => r.data),
    onSettled: invalidate,
  });
}

export function useDeleteApplication(id: string) {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: () => api.delete<void>(`${base}/${id}`),
    onSettled: invalidate,
  });
}

export function useAddActivity(id: string) {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: (input: { type: string; occurredAt?: string; notes?: string; contactName?: string }) =>
      api.post<Envelope<unknown>>(`${base}/${id}/activities`, input),
    onSettled: invalidate,
  });
}

export function useAddDeadline(id: string) {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: (input: { type: string; dueAt: string; notes?: string; contactName?: string }) =>
      api.post<Envelope<ApplicationDeadline, { created: boolean }>>(`${base}/${id}/deadlines`, input),
    onSettled: invalidate,
  });
}

export function useUpdateDeadline(id: string) {
  const invalidate = useInvalidateApplications();
  return useMutation({
    mutationFn: ({ deadlineId, ...input }: { deadlineId: string; completed?: boolean; dueAt?: string; notes?: string | null }) =>
      api.patch<Envelope<ApplicationDeadline>>(`${base}/${id}/deadlines/${deadlineId}`, input),
    onSettled: invalidate,
  });
}
