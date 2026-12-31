import { resolveRanges, type DateRange } from "@/lib/analytics-period";
import type { CategoryColor } from "@/lib/categories";
import {
  APP_TIMEZONE,
  dbDateToISODate,
  isoDateToDbDate,
  toISODateInTimeZone,
  todayInTimeZone,
} from "@/lib/dates";
import type { AnalyticsQuery } from "@/lib/validations/analytics";
import {
  findCategoriesByIds,
  groupJournalsByDateAndCategory,
} from "@/server/repositories/analytics-repository";
import { findUserCreatedAt } from "@/server/repositories/user-repository";

import {
  aggregate,
  totalsOf,
  type Analytics,
  type AnalyticsRow,
} from "./analytics-aggregate";
import type { CategoryRef } from "./journal-view";

const inRange = (row: AnalyticsRow, range: DateRange) =>
  row.studyDate >= range.from && row.studyDate <= range.to;

/** 기간 통계(docs/API.md §8). 이번 기간과 이전 기간을 한 번에 조회해 같은 집계 함수로 계산한다. */
export async function getAnalytics(
  userId: string,
  query: AnalyticsQuery,
  now: Date = new Date(),
): Promise<Analytics> {
  const { range, previousRange } = resolveRanges(
    query,
    todayInTimeZone(APP_TIMEZONE, now),
  );

  const [groups, user] = await Promise.all([
    groupJournalsByDateAndCategory(
      userId,
      isoDateToDbDate(previousRange.from),
      isoDateToDbDate(range.to),
    ),
    findUserCreatedAt(userId),
  ]);
  const rows: AnalyticsRow[] = groups.map((group) => ({
    studyDate: dbDateToISODate(group.studyDate),
    categoryId: group.categoryId,
    minutes: group._sum.durationMinutes ?? 0,
    count: group._count._all,
  }));
  const current = rows.filter((row) => inRange(row, range));

  const categoryIds = [
    ...new Set(current.flatMap((row) => row.categoryId ?? [])),
  ];
  const categories = new Map<string, CategoryRef>(
    (await findCategoriesByIds(userId, categoryIds)).map((category) => [
      category.id,
      // DB CHECK 제약이 8개 토큰 키만 허용한다.
      { ...category, color: category.color as CategoryColor },
    ]),
  );

  const signupDate = toISODateInTimeZone(user.createdAt, APP_TIMEZONE);
  return {
    range,
    previousRange,
    ...aggregate(current, range, categories),
    previous:
      previousRange.to < signupDate
        ? null
        : totalsOf(rows.filter((row) => inRange(row, previousRange))),
  };
}
