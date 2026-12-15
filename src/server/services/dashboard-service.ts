import {
  addDays,
  APP_TIMEZONE,
  dbDateToISODate,
  isoDateToDbDate,
  startOfWeek,
  todayInTimeZone,
} from "@/lib/dates";
import { groupJournalsByDateAndCategory } from "@/server/repositories/analytics-repository";
import { findRecentJournals } from "@/server/repositories/journal-repository";

import { dailyOf, type DailyPoint } from "./analytics-aggregate";
import { toJournalSummary, type JournalSummary } from "./journal-view";
import { getDueReviews } from "./review-service";

/** docs/API.md §7 응답 타입 */
export type Dashboard = {
  /** 기록 0개 */
  isNewUser: boolean;
  today: { minutes: number; count: number };
  /** daily는 이번 주 월~일 7칸 */
  week: { minutes: number; daily: DailyPoint[] };
  review: { todayCount: number; overdueCount: number; top: JournalSummary[] };
  recent: JournalSummary[];
};

const REVIEW_TOP = 3;
const RECENT_COUNT = 5;

/** 오늘·이번 주는 학습일(KST) 기준이다. 시간 미입력 기록은 분 합계에서만 빠진다. */
export async function getDashboard(userId: string): Promise<Dashboard> {
  const today = todayInTimeZone(APP_TIMEZONE);
  const week = { from: startOfWeek(today), to: addDays(startOfWeek(today), 6) };

  const [groups, due, recentRows] = await Promise.all([
    groupJournalsByDateAndCategory(
      userId,
      isoDateToDbDate(week.from),
      isoDateToDbDate(week.to),
    ),
    getDueReviews(userId, today),
    findRecentJournals(userId, RECENT_COUNT),
  ]);

  const daily = dailyOf(
    groups.map((group) => ({
      studyDate: dbDateToISODate(group.studyDate),
      categoryId: group.categoryId,
      minutes: group._sum.durationMinutes ?? 0,
      count: group._count._all,
    })),
    week,
  );
  const todayPoint = daily.find((point) => point.date === today)!;

  return {
    isNewUser: recentRows.length === 0,
    today: { minutes: todayPoint.minutes, count: todayPoint.count },
    week: {
      minutes: daily.reduce((sum, point) => sum + point.minutes, 0),
      daily,
    },
    review: {
      todayCount: due.todayCount,
      overdueCount: due.overdueCount,
      top: due.items.slice(0, REVIEW_TOP),
    },
    recent: recentRows.map((row) => toJournalSummary(row, today)),
  };
}
