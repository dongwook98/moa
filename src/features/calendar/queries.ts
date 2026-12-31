import { queryOptions } from "@tanstack/react-query";

import { apiFetch } from "@/lib/api/client";
import type { ISOMonth } from "@/lib/dates";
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

export const calendarQueries = {
  month: (month: ISOMonth) =>
    queryOptions({
      queryKey: calendarKeys.month(month),
      queryFn: () => fetchCalendarMonth(month),
    }),
};
