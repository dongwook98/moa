import {
  analyticsQuerySchema,
  type AnalyticsQuery,
} from "@/lib/validations/analytics";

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

/** 분석 파라미터를 URL·API 쿼리로 쓴다. */
export function toSearchParams(params: AnalyticsQuery): URLSearchParams {
  return new URLSearchParams(
    params.preset === "custom"
      ? { preset: "custom", from: params.from, to: params.to }
      : { preset: params.preset },
  );
}
