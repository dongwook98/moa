import { queryOptions, type QueryClient } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { ISODate } from "@/lib/dates";
import type { Paginated } from "@/lib/pagination";
import type { ReviewSessionInput, ReviewTab } from "@/lib/validations/review";
import type {
  JournalSummary,
  ReviewSession,
} from "@/server/services/journal-view";
import type {
  DoneReviewItem,
  TodayReviews,
} from "@/server/services/review-view";

export type ReviewListData = {
  today: TodayReviews;
  upcoming: Paginated<JournalSummary>;
  done: Paginated<DoneReviewItem>;
};

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 오늘 탭은 page 1로 고정한다. */
export const reviewKeys = {
  all: ["reviews"] as const,
  list: (tab: ReviewTab, page: number) =>
    ["reviews", tab, tab === "today" ? 1 : page] as const,
};

export function fetchReviews<T extends ReviewTab>(tab: T, page: number) {
  const params = new URLSearchParams({ tab });
  if (tab !== "today") params.set("page", String(page));
  return apiFetch<ReviewListData[T]>(`/api/reviews?${params}`);
}

export const reviewQueries = {
  list: <T extends ReviewTab>(tab: T, page: number) =>
    queryOptions({
      queryKey: reviewKeys.list(tab, page),
      queryFn: () => fetchReviews(tab, page),
    }),
};

export function setReviewSchedule(journalId: string, nextReviewDate: ISODate) {
  return apiFetch<{ nextReviewDate: ISODate }>(
    `/api/journals/${journalId}/review-schedule`,
    { method: "PUT", body: { nextReviewDate } },
  );
}

export function deleteReviewSchedule(journalId: string) {
  return apiFetch<void>(`/api/journals/${journalId}/review-schedule`, {
    method: "DELETE",
  });
}

export function completeReview(journalId: string, input: ReviewSessionInput) {
  return apiFetch<{ session: ReviewSession; isFirstReview: boolean }>(
    `/api/journals/${journalId}/review-sessions`,
    { method: "POST", body: input },
  );
}

/** 복습 일정 변경·복습 완료 후 무효화할 데이터(docs/API.md §12) */
const AFFECTED_BY_REVIEW_CHANGE = ["journals", "reviews", "dashboard"] as const;

export function invalidateAfterReviewChange(queryClient: QueryClient) {
  return Promise.all(
    AFFECTED_BY_REVIEW_CHANGE.map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
}
