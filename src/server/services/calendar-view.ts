import type { CategoryColor } from "@/lib/categories";
import { dbDateToISODate, type ISODate, type ISOMonth } from "@/lib/dates";
import type { CalendarJournalRow } from "@/server/repositories/calendar-repository";

/** docs/API.md §5 */
export type CalendarDay = {
  date: ISODate;
  count: number;
  totalMinutes: number;
  categoryColors: (CategoryColor | "none")[];
};

export type CalendarMonth = { month: ISOMonth; days: CalendarDay[] };

const MAX_COLORS = 3;

/** 기록이 있는 날만 담는다. rows의 순서(날짜, 같은 날은 기록 순서)를 그대로 따른다. */
export function toCalendarMonth(
  month: ISOMonth,
  rows: CalendarJournalRow[],
): CalendarMonth {
  const days = new Map<ISODate, CalendarDay>();
  for (const row of rows) {
    const date = dbDateToISODate(row.studyDate);
    let day = days.get(date);
    if (!day) {
      day = { date, count: 0, totalMinutes: 0, categoryColors: [] };
      days.set(date, day);
    }
    day.count += 1;
    day.totalMinutes += row.durationMinutes ?? 0;
    if (day.categoryColors.length < MAX_COLORS) {
      day.categoryColors.push(
        (row.category?.color as CategoryColor | undefined) ?? "none",
      );
    }
  }
  return { month, days: [...days.values()] };
}
