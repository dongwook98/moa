import type { ISODate } from "@/lib/dates";

import type {
  CategoryRef,
  JournalSummary,
  ReviewSession,
} from "./journal-view";

/** GET /api/reviews?tab=today 응답. docs/API.md §6 */
export type TodayReviews = {
  items: JournalSummary[];
  overdueCount: number;
  todayCount: number;
  /** 내일 이후 가장 가까운 복습일. 오늘 탭 빈 상태의 안내에 쓴다. */
  nextUpcomingDate: ISODate | null;
};

/** GET /api/reviews?tab=done 항목. docs/API.md §6 */
export type DoneReviewItem = {
  session: ReviewSession;
  journal: { id: string; title: string; category: CategoryRef | null };
};
