import { useQuery } from "@tanstack/react-query";
import { api } from "../../services/api/client";
import type { Dashboard, Envelope } from "../../types/api";

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: ({ signal }) => api.get<Envelope<Dashboard>>("/api/v1/dashboard", { signal }).then((r) => r.data),
  });
}

/** Live API health for the header readout — a real signal, not decoration. */
export function useApiHealth() {
  return useQuery({
    queryKey: ["health"],
    queryFn: async ({ signal }) => {
      const started = performance.now();
      await api.get<unknown>("/health", { signal, auth: false, timeoutMs: 5000 });
      return { latencyMs: Math.round(performance.now() - started) };
    },
    refetchInterval: 30_000,
    retry: false,
  });
}
