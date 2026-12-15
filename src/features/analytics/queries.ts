import { apiFetch } from "@/lib/api/client";
import {
  analyticsQuerySchema,
  type AnalyticsQuery,
} from "@/lib/validations/analytics";
import type { Analytics } from "@/server/services/analytics-aggregate";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 서버 prefetch도 같은 키를 쓴다. */
export const analyticsKeys = {
  all: ["analytics"] as const,
  detail: (params: AnalyticsQuery) => ["analytics", params] as const,
};

export function toSearchParams(params: AnalyticsQuery): URLSearchParams {
  return new URLSearchParams(
    params.preset === "custom"
      ? { preset: "custom", from: params.from, to: params.to }
      : { preset: params.preset },
  );
}

export function fetchAnalytics(params: AnalyticsQuery) {
  return apiFetch<Analytics>(`/api/analytics?${toSearchParams(params)}`);
}

/** URL 쿼리를 분석 파라미터로 읽는다. 잘못된 값은 이번 주로 본다. */
export function parseAnalyticsParams(
  query: Record<string, string | string[] | undefined>,
): AnalyticsQuery {
  const strings = Object.fromEntries(
    Object.entries(query).filter(
      (entry): entry is [string, string] => typeof entry[1] === "string",
    ),
  );
  const parsed = analyticsQuerySchema.safeParse(strings);
  return parsed.success ? parsed.data : { preset: "week" };
}
