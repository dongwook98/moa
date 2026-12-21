import {
  addDays,
  daysBetween,
  endOfMonth,
  startOfMonth,
  startOfWeek,
  type ISODate,
} from "@/lib/dates";
import type { AnalyticsQuery } from "@/lib/validations/analytics";

import type { CategoryRef } from "./journal-view";

/** 분석 집계 규칙(docs/TECH_SPEC.md §8, docs/API.md §8). DB와 무관한 순수 함수만 둔다. */

export type DateRange = { from: ISODate; to: ISODate };

export type Totals = { minutes: number; studyDays: number; count: number };
export type DailyPoint = { date: ISODate; minutes: number; count: number };
export type CategoryShare = {
  category: CategoryRef | null;
  minutes: number;
  ratio: number;
  count: number;
};

export type Analytics = {
  range: DateRange;
  previousRange: DateRange;
  totals: Totals;
  /** 이전 기간 전체가 가입 전이면 null(비교 줄 숨김) */
  previous: Totals | null;
  daily: DailyPoint[];
  byCategory: CategoryShare[];
};

/** (학습일, 분야)별로 묶은 기록. minutes는 시간 입력된 기록만의 합이다. */
export type AnalyticsRow = {
  studyDate: ISODate;
  categoryId: string | null;
  minutes: number;
  count: number;
};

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

const RATIO_UNITS = 1000;

/**
 * 값의 비중을 0.001 단위로 반올림하되 합이 정확히 1이 되도록 최대 잔여 방식으로 나눈다.
 * 합계가 0이면 모두 0.
 */
export function largestRemainderRatios(values: number[]): number[] {
  const total = values.reduce((sum, value) => sum + value, 0);
  if (total === 0) return values.map(() => 0);
  const exact = values.map((value) => (value / total) * RATIO_UNITS);
  const units = exact.map(Math.floor);
  let left = RATIO_UNITS - units.reduce((sum, unit) => sum + unit, 0);
  const byRemainder = exact
    .map((value, index) => ({ index, remainder: value - units[index] }))
    .sort((a, b) => b.remainder - a.remainder || a.index - b.index);
  for (const { index } of byRemainder) {
    if (left === 0) break;
    units[index] += 1;
    left -= 1;
  }
  return units.map((unit) => unit / RATIO_UNITS);
}

export function totalsOf(rows: AnalyticsRow[]): Totals {
  const days = new Set<ISODate>();
  let minutes = 0;
  let count = 0;
  for (const row of rows) {
    minutes += row.minutes;
    count += row.count;
    if (row.count > 0) days.add(row.studyDate);
  }
  return { minutes, studyDays: days.size, count };
}

/** range의 날짜마다 한 칸. 기록이 없는 날은 0으로 채운다. */
export function dailyOf(rows: AnalyticsRow[], range: DateRange): DailyPoint[] {
  const byDate = new Map<ISODate, DailyPoint>();
  for (let date = range.from; date <= range.to; date = addDays(date, 1)) {
    byDate.set(date, { date, minutes: 0, count: 0 });
  }
  for (const row of rows) {
    const point = byDate.get(row.studyDate);
    if (!point) continue;
    point.minutes += row.minutes;
    point.count += row.count;
  }
  return [...byDate.values()];
}

function byCategoryOf(
  rows: AnalyticsRow[],
  categories: ReadonlyMap<string, CategoryRef>,
): CategoryShare[] {
  const groups = new Map<string | null, { minutes: number; count: number }>();
  for (const row of rows) {
    // 분야를 찾지 못하면(조회 사이 삭제 등) 미분류로 센다.
    const key =
      row.categoryId && categories.has(row.categoryId) ? row.categoryId : null;
    const group = groups.get(key) ?? { minutes: 0, count: 0 };
    group.minutes += row.minutes;
    group.count += row.count;
    groups.set(key, group);
  }
  const shares = [...groups].map(([key, group]) => ({
    category: key === null ? null : categories.get(key)!,
    ...group,
  }));
  // 시간 내림차순 → 기록 수 내림차순 → 이름순, 미분류는 같은 순위의 맨 뒤
  shares.sort(
    (a, b) =>
      b.minutes - a.minutes ||
      b.count - a.count ||
      (a.category === null ? 1 : 0) - (b.category === null ? 1 : 0) ||
      (a.category?.name ?? "").localeCompare(b.category?.name ?? "", "ko"),
  );
  const ratios = largestRemainderRatios(shares.map((share) => share.minutes));
  return shares.map((share, index) => ({
    category: share.category,
    minutes: share.minutes,
    ratio: ratios[index],
    count: share.count,
  }));
}

/** 한 기간의 집계. rows는 이미 그 기간으로 걸러진 값이다. */
export function aggregate(
  rows: AnalyticsRow[],
  range: DateRange,
  categories: ReadonlyMap<string, CategoryRef>,
): Pick<Analytics, "totals" | "daily" | "byCategory"> {
  return {
    totals: totalsOf(rows),
    daily: dailyOf(rows, range),
    byCategory: byCategoryOf(rows, categories),
  };
}
