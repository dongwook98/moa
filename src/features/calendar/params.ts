import { parseListParams } from "@/features/journal/list-params";
import {
  isISODate,
  isISOMonth,
  type ISODate,
  type ISOMonth,
} from "@/lib/dates";

export type CalendarParams = { month: ISOMonth; date: ISODate | null };

/**
 * URL의 ?month=&date=가 원천이다(TECH_SPEC §6). 잘못된 month는 이번 달로,
 * 잘못되었거나 그 달이 아닌 date는 선택 없음으로 본다.
 */
export function parseCalendarParams(
  raw: { month?: string | null; date?: string | null },
  currentMonth: ISOMonth,
): CalendarParams {
  const month = raw.month && isISOMonth(raw.month) ? raw.month : currentMonth;
  const date =
    raw.date && isISODate(raw.date) && raw.date.startsWith(`${month}-`)
      ? raw.date
      : null;
  return { month, date };
}

export function calendarHref(month: ISOMonth, date?: ISODate): string {
  const params = new URLSearchParams({ month });
  if (date) params.set("date", date);
  return `/calendar?${params}`;
}

/**
 * 선택 날짜의 기록 목록 조건: GET /api/journals?from=D&to=D (docs/API.md §5).
 * 기록 목록과 같은 조건·키(`journalKeys.list`)를 써서 캐시를 공유하고, `journals` 무효화로 함께 갱신된다.
 */
export function dayJournalsParams(date: ISODate) {
  return parseListParams({ from: date, to: date });
}
