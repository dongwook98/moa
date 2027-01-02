import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { AnalyticsQuery } from "@/lib/validations/analytics";
import type { Analytics } from "@/server/services/analytics-aggregate";

import { toSearchParams } from "./params";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 서버 prefetch도 같은 키를 쓴다. */
export const analyticsKeys = {
  all: ["analytics"] as const,
  detail: (params: AnalyticsQuery) => ["analytics", params] as const,
};

export function fetchAnalytics(params: AnalyticsQuery) {
  return apiFetch<Analytics>(`/api/analytics?${toSearchParams(params)}`);
}

export const analyticsQueries = {
  detail: (params: AnalyticsQuery) =>
    queryOptions({
      queryKey: analyticsKeys.detail(params),
      queryFn: () => fetchAnalytics(params),
    }),
};
