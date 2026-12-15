import { describe, expect, it } from "vitest";

import { analyticsQuerySchema } from "@/lib/validations/analytics";

import {
  aggregate,
  largestRemainderRatios,
  resolveRanges,
  type AnalyticsRow,
} from "./analytics-aggregate";
import type { CategoryRef } from "./journal-view";

describe("analyticsQuerySchema", () => {
  const parse = (query: Record<string, string>) =>
    analyticsQuerySchema.safeParse(query);

  it("기본은 이번 주", () => {
    expect(parse({}).data).toEqual({ preset: "week" });
  });

  it("custom은 from·to가 모두 필요하다", () => {
    expect(parse({ preset: "custom", from: "2026-12-01" }).success).toBe(false);
    expect(
      parse({ preset: "custom", from: "2026-12-01", to: "2026-12-10" }).data,
    ).toEqual({ preset: "custom", from: "2026-12-01", to: "2026-12-10" });
  });

  it("custom은 from ≤ to, 최대 366일", () => {
    expect(
      parse({ preset: "custom", from: "2026-12-10", to: "2026-12-01" }).success,
    ).toBe(false);
    expect(
      parse({ preset: "custom", from: "2026-12-10", to: "2026-12-10" }).success,
    ).toBe(true);
    // 2027-01-01 ~ 2028-01-01 = 366일
    expect(
      parse({ preset: "custom", from: "2027-01-01", to: "2028-01-01" }).success,
    ).toBe(true);
    expect(
      parse({ preset: "custom", from: "2027-01-01", to: "2028-01-02" }).success,
    ).toBe(false);
  });

  it("알 수 없는 preset과 잘못된 날짜는 실패", () => {
    expect(parse({ preset: "year" }).success).toBe(false);
    expect(
      parse({ preset: "custom", from: "2026-02-30", to: "2026-03-01" }).success,
    ).toBe(false);
  });

  it("custom이 아니면 from·to를 무시한다", () => {
    expect(parse({ preset: "30d", from: "x" }).data).toEqual({
      preset: "30d",
    });
  });
});

describe("resolveRanges", () => {
  const today = "2026-12-16"; // 수요일

  it("이번 주는 월~일, 이전 기간은 지난주", () => {
    expect(resolveRanges({ preset: "week" }, today)).toEqual({
      range: { from: "2026-12-14", to: "2026-12-20" },
      previousRange: { from: "2026-12-07", to: "2026-12-13" },
    });
  });

  it("이번 달은 1일~말일, 이전 기간은 지난 달력월", () => {
    expect(resolveRanges({ preset: "month" }, today)).toEqual({
      range: { from: "2026-12-01", to: "2026-12-31" },
      previousRange: { from: "2026-11-01", to: "2026-11-30" },
    });
    expect(resolveRanges({ preset: "month" }, "2026-03-31")).toEqual({
      range: { from: "2026-03-01", to: "2026-03-31" },
      previousRange: { from: "2026-02-01", to: "2026-02-28" },
    });
    expect(resolveRanges({ preset: "month" }, "2027-01-05")).toEqual({
      range: { from: "2027-01-01", to: "2027-01-31" },
      previousRange: { from: "2026-12-01", to: "2026-12-31" },
    });
  });

  it("최근 30일은 오늘 포함 30일, 이전 기간은 그 앞 30일", () => {
    expect(resolveRanges({ preset: "30d" }, today)).toEqual({
      range: { from: "2026-11-17", to: "2026-12-16" },
      previousRange: { from: "2026-10-18", to: "2026-11-16" },
    });
  });

  it("직접 선택은 같은 길이의 직전 기간", () => {
    expect(
      resolveRanges(
        { preset: "custom", from: "2026-12-10", to: "2026-12-12" },
        today,
      ),
    ).toEqual({
      range: { from: "2026-12-10", to: "2026-12-12" },
      previousRange: { from: "2026-12-07", to: "2026-12-09" },
    });
  });
});

describe("largestRemainderRatios", () => {
  it("합이 정확히 1이 되도록 0.001 단위로 반올림한다", () => {
    const ratios = largestRemainderRatios([1, 1, 1]);
    expect(ratios).toEqual([0.334, 0.333, 0.333]);
    expect(ratios.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it("나머지가 큰 쪽에 먼저 더한다", () => {
    // 2/3 = 0.6666…, 1/3 = 0.3333…
    expect(largestRemainderRatios([2, 1])).toEqual([0.667, 0.333]);
  });

  it("합계가 0이면 모두 0", () => {
    expect(largestRemainderRatios([0, 0])).toEqual([0, 0]);
    expect(largestRemainderRatios([])).toEqual([]);
  });
});

describe("aggregate", () => {
  const react = { id: "c-react", name: "React", color: "sky" } as const;
  const algo = { id: "c-algo", name: "알고리즘", color: "peach" } as const;
  const categories = new Map<string, CategoryRef>([
    [react.id, react],
    [algo.id, algo],
  ]);
  const range = { from: "2026-12-14", to: "2026-12-20" };

  const rows: AnalyticsRow[] = [
    { studyDate: "2026-12-14", categoryId: react.id, minutes: 90, count: 2 },
    { studyDate: "2026-12-14", categoryId: null, minutes: 30, count: 1 },
    { studyDate: "2026-12-16", categoryId: algo.id, minutes: 60, count: 1 },
    // 시간 미입력 기록만 있는 날
    { studyDate: "2026-12-18", categoryId: react.id, minutes: 0, count: 1 },
  ];

  it("총 시간·학습 일수·기록 수 (시간 미입력은 일수·기록 수에만 포함)", () => {
    expect(aggregate(rows, range, categories).totals).toEqual({
      minutes: 180,
      studyDays: 3,
      count: 5,
    });
  });

  it("일별 추이는 범위의 모든 날짜를 포함하고 빈 날은 0", () => {
    expect(aggregate(rows, range, categories).daily).toEqual([
      { date: "2026-12-14", minutes: 120, count: 3 },
      { date: "2026-12-15", minutes: 0, count: 0 },
      { date: "2026-12-16", minutes: 60, count: 1 },
      { date: "2026-12-17", minutes: 0, count: 0 },
      { date: "2026-12-18", minutes: 0, count: 1 },
      { date: "2026-12-19", minutes: 0, count: 0 },
      { date: "2026-12-20", minutes: 0, count: 0 },
    ]);
  });

  it("분야별은 미분류(null) 포함, 시간 내림차순, ratio 합 1", () => {
    expect(aggregate(rows, range, categories).byCategory).toEqual([
      { category: react, minutes: 90, ratio: 0.5, count: 3 },
      { category: algo, minutes: 60, ratio: 0.333, count: 1 },
      { category: null, minutes: 30, ratio: 0.167, count: 1 },
    ]);
  });

  it("시간이 같으면 기록 수 → 이름순, 미분류는 맨 뒤", () => {
    const next = { id: "c-next", name: "Next", color: "teal" } as const;
    const tied: AnalyticsRow[] = [
      { studyDate: "2026-12-14", categoryId: null, minutes: 30, count: 1 },
      { studyDate: "2026-12-14", categoryId: react.id, minutes: 30, count: 1 },
      { studyDate: "2026-12-15", categoryId: next.id, minutes: 30, count: 1 },
      { studyDate: "2026-12-15", categoryId: algo.id, minutes: 30, count: 2 },
    ];
    const withNext = new Map([...categories, [next.id, next]]);
    expect(
      aggregate(tied, range, withNext).byCategory.map(
        (c) => c.category?.name ?? null,
      ),
    ).toEqual(["알고리즘", "Next", "React", null]);
  });

  it("학습 시간이 0이면 ratio는 모두 0", () => {
    const noMinutes: AnalyticsRow[] = [
      { studyDate: "2026-12-14", categoryId: react.id, minutes: 0, count: 1 },
      { studyDate: "2026-12-15", categoryId: null, minutes: 0, count: 2 },
    ];
    expect(aggregate(noMinutes, range, categories).byCategory).toEqual([
      { category: null, minutes: 0, ratio: 0, count: 2 },
      { category: react, minutes: 0, ratio: 0, count: 1 },
    ]);
  });

  it("기록이 없으면 0과 빈 분야 목록", () => {
    const result = aggregate([], range, categories);
    expect(result.totals).toEqual({ minutes: 0, studyDays: 0, count: 0 });
    expect(result.daily).toHaveLength(7);
    expect(result.byCategory).toEqual([]);
  });
});
