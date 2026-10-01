import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type { Envelope, MemoryItem } from "../../types/api";

const base = "/api/v1/memory";

export function useMemory() {
  return useQuery({
    queryKey: ["memory"],
    queryFn: ({ signal }) => api.get<Envelope<MemoryItem[]>>(base, { signal }).then((r) => r.data),
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  // Memories shared for matching change recommendations and readiness too.
  return () =>
    Promise.all([["memory"], ["dashboard"], ["recommendations"], ["readiness"], ["next-actions"], ["agents"]].map((queryKey) => qc.invalidateQueries({ queryKey })));
}

export function useCreateMemory() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: { category: string; content: string; visibility: string }) => api.post<Envelope<MemoryItem>>(base, input),
    onSuccess: invalidate,
  });
}

export function useUpdateMemory() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: ({ id, ...input }: { id: string; content?: string; visibility?: string }) => api.patch<Envelope<MemoryItem>>(`${base}/${id}`, input),
    onSuccess: invalidate,
  });
}

export function useDeleteMemory() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`${base}/${id}`),
    onSuccess: invalidate,
  });
}
