import {
  reviewListQuerySchema,
  type ReviewListQuery,
} from "@/lib/validations/review";

type RawParams = Record<string, string | string[] | null | undefined>;

const first = (value: RawParams[string]) =>
  typeof value === "string" ? value : undefined;

/** URL의 tab·page를 읽는다. 잘못된 값은 오늘 탭 1페이지로 본다. 서버 prefetch와 화면이 같이 쓴다. */
export function parseReviewParams(raw: RawParams): ReviewListQuery {
  const parsed = reviewListQuerySchema.safeParse({
    tab: first(raw.tab),
    page: first(raw.page),
  });
  return parsed.success ? parsed.data : { tab: "today", page: 1 };
}
