import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import { ApiError } from "../../services/api/errors";
import type { Completeness, Envelope, UserProfile } from "../../types/api";

const base = "/api/v1/profile";

/** `null` means "no profile yet" (404), which is a normal state, not an error. */
export function useProfile() {
  return useQuery({
    queryKey: ["profile"],
    queryFn: async ({ signal }) => {
      try {
        return await api.get<Envelope<UserProfile, { completeness: Completeness }>>(base, { signal });
      } catch (err) {
        if (err instanceof ApiError && err.kind === "not_found") return null;
        throw err;
      }
    },
  });
}

function useInvalidate() {
  const qc = useQueryClient();
  // The profile is the source of truth: everything computed from it is refreshed with it.
  return () =>
    Promise.all(
      [["profile"], ["dashboard"], ["readiness"], ["recommendations"], ["next-actions"], ["easy-apply"], ["agents"], ["matches"]].map((queryKey) =>
        qc.invalidateQueries({ queryKey })
      )
    );
}

export function useSaveProfile(exists: boolean) {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (input: Record<string, unknown>) =>
      exists ? api.patch<Envelope<UserProfile>>(base, input) : api.post<Envelope<UserProfile>>(base, input),
    onSuccess: invalidate,
  });
}
