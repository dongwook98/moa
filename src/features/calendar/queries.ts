import { apiFetch } from "@/lib/api/client";
import type { ISODate, ISOMonth } from "@/lib/dates";
import type { Paginated } from "@/lib/pagination";
import type { CalendarMonth } from "@/server/services/calendar-view";
import type { JournalSummary } from "@/server/services/journal-view";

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
 * 선택 날짜의 기록 목록: GET /api/journals?from=D&to=D (docs/API.md §5).
 * 기록 목록 키 아래에 두어 기록 변경 시 `journals` 무효화로 함께 갱신된다.
 */
export const dayJournalsKey = (date: ISODate) =>
  ["journals", "list", { page: 1, from: date, to: date }] as const;

export function fetchJournalsOnDate(date: ISODate) {
  return apiFetch<Paginated<JournalSummary>>(
    `/api/journals?${new URLSearchParams({ from: date, to: date })}`,
  );
}
