import { parseListParams } from "@/features/journal/list-params";
import { apiFetch } from "@/lib/api/client";
import type { ISODate, ISOMonth } from "@/lib/dates";
import type { CalendarMonth } from "@/server/services/calendar-view";

/** query key. 사용자 ID는 넣지 않는다(docs/API.md §12). 서버 prefetch도 같은 키를 쓴다. */
export const calendarKeys = {
  month: (month: ISOMonth) => ["calendar", month] as const,
};

export function fetchCalendarMonth(month: ISOMonth) {
  return apiFetch<CalendarMonth>(
    `/api/calendar?${new URLSearchParams({ month })}`,
  );
}

/**
 * 선택 날짜의 기록 목록 조건: GET /api/journals?from=D&to=D (docs/API.md §5).
 * 기록 목록과 같은 조건·키(`journalKeys.list`)를 써서 캐시를 공유하고, `journals` 무효화로 함께 갱신된다.
 */
export function dayJournalsParams(date: ISODate) {
  return parseListParams({ from: date, to: date });
}
