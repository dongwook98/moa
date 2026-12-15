import { isoDateToDbDate, monthRange, type ISOMonth } from "@/lib/dates";
import { findCalendarJournals } from "@/server/repositories/calendar-repository";

import { toCalendarMonth, type CalendarMonth } from "./calendar-view";

/** 한 달의 날짜별 기록 요약(docs/API.md §5). 달 경계는 KST 달력 날짜 기준이다. */
export async function getCalendarMonth(
  userId: string,
  month: ISOMonth,
): Promise<CalendarMonth> {
  const { first, last } = monthRange(month);
  const rows = await findCalendarJournals(
    userId,
    isoDateToDbDate(first),
    isoDateToDbDate(last),
  );
  return toCalendarMonth(month, rows);
}
