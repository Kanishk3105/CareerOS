import { useQuery } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type { ActivityEntry, Envelope } from "../../types/api";

export function useActivity(limit = 50) {
  return useQuery({
    queryKey: ["activity", limit],
    queryFn: ({ signal }) => api.get<Envelope<ActivityEntry[]>>("/api/v1/activity", { signal, query: { limit } }).then((r) => r.data),
  });
}
