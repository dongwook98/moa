import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { TagRef } from "@/server/services/journal-view";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). */
export const tagKeys = {
  all: ["tags"] as const,
  search: (q: string) => ["tags", q] as const,
};

export function fetchTags(q: string) {
  return apiFetch<TagRef[]>(`/api/tags?q=${encodeURIComponent(q)}`);
}

export const tagQueries = {
  search: (q: string) =>
    queryOptions({
      queryKey: tagKeys.search(q),
      queryFn: () => fetchTags(q),
      staleTime: 30_000,
    }),
};
