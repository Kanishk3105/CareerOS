import { useMemo } from "react";
import { useSearchParams } from "react-router";
import type { ApplicationListParams } from "./api";

/**
 * Filters, sort and page live in the URL, so a filtered view survives
 * reload, can be bookmarked, and works with Back (SRS-005 §18.3).
 */
export function useListParams() {
  const [params, setParams] = useSearchParams();

  const value = useMemo(
    () => ({
      q: params.get("q") ?? "",
      statuses: (params.get("status") ?? "").split(",").filter(Boolean),
      sort: params.get("sort") ?? "lastActivityAt",
      page: Math.max(1, Number(params.get("page")) || 1),
      archived: params.get("archived") === "1",
    }),
    [params]
  );

  function update(patch: Partial<{ q: string; statuses: string[]; sort: string; page: number; archived: boolean }>) {
    const next = new URLSearchParams(params);
    const apply = (key: string, v: string | null) => (v ? next.set(key, v) : next.delete(key));
    if (patch.q !== undefined) apply("q", patch.q.trim() || null);
    if (patch.statuses !== undefined) apply("status", patch.statuses.join(",") || null);
    if (patch.sort !== undefined) apply("sort", patch.sort === "lastActivityAt" ? null : patch.sort);
    if (patch.archived !== undefined) apply("archived", patch.archived ? "1" : null);
    // Any filter change returns to page 1; only an explicit page change keeps it.
    apply("page", patch.page !== undefined && patch.page > 1 ? String(patch.page) : null);
    setParams(next, { replace: patch.q !== undefined });
  }

  const apiParams: ApplicationListParams = {
    search: value.q || undefined,
    status: value.statuses.length ? value.statuses.join(",") : undefined,
    sort: value.sort,
    page: value.page,
    pageSize: 20,
    includeArchived: value.archived,
  };

  return { value, update, apiParams, hasFilters: Boolean(value.q || value.statuses.length || value.archived) };
}
