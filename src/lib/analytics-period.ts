import {
  addDays,
  daysBetween,
  endOfMonth,
  startOfMonth,
  startOfWeek,
  type ISODate,
} from "@/lib/dates";
import type { AnalyticsQuery } from "@/lib/validations/analytics";

/** 분석 기간 계산. 서버 집계와 화면(기간 선택)이 같은 규칙을 쓰도록 순수 함수로 둔다. */

export type DateRange = { from: ISODate; to: ISODate };

/**
 * 프리셋의 기간과 비교할 이전 기간.
 * 주는 월~일, 달은 1일~말일 전체. 이전 기간은 같은 길이의 직전 기간이고,
 * 이번 달만 지난 달력월과 비교한다(docs/decisions.md D52).
 */
export function resolveRanges(
  query: AnalyticsQuery,
  today: ISODate,
): { range: DateRange; previousRange: DateRange } {
  if (query.preset === "month") {
    const from = startOfMonth(today);
    const previousTo = addDays(from, -1);
    return {
      range: { from, to: endOfMonth(today) },
      previousRange: { from: startOfMonth(previousTo), to: previousTo },
    };
  }
  const range: DateRange =
    query.preset === "week"
      ? { from: startOfWeek(today), to: addDays(startOfWeek(today), 6) }
      : query.preset === "30d"
        ? { from: addDays(today, -29), to: today }
        : { from: query.from, to: query.to };
  const length = daysBetween(range.from, range.to) + 1;
  return {
    range,
    previousRange: {
      from: addDays(range.from, -length),
      to: addDays(range.from, -1),
    },
  };
}
