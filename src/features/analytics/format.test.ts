import { describe, expect, it } from "vitest";

import type { Analytics } from "@/server/services/analytics-aggregate";

import { changeOf, copula, formatRange, summarize } from "./format";

describe("changeOf", () => {
  it("이전 값 대비 증감률을 정수 %로", () => {
    expect(changeOf(120, 100)).toEqual({ text: "+20%", trend: "up" });
    expect(changeOf(50, 200)).toEqual({ text: "-75%", trend: "down" });
    expect(changeOf(100, 100)).toEqual({ text: "0%", trend: "flat" });
    expect(changeOf(1, 3)).toEqual({ text: "-67%", trend: "down" });
  });

  it("이전 값이 0이면 비율 대신 -", () => {
    expect(changeOf(30, 0)).toEqual({ text: "-", trend: "none" });
    expect(changeOf(0, 0)).toEqual({ text: "-", trend: "none" });
  });
});

describe("formatRange", () => {
  it("요일을 붙여 보여 준다", () => {
    expect(formatRange({ from: "2026-12-14", to: "2026-12-20" })).toBe(
      "12월 14일 (월) – 12월 20일 (일)",
    );
  });

  it("하루면 한 날짜만", () => {
    expect(formatRange({ from: "2026-12-14", to: "2026-12-14" })).toBe(
      "12월 14일 (월)",
    );
  });

  it("연도가 다르면 연도를 붙인다", () => {
    expect(formatRange({ from: "2026-12-28", to: "2027-01-03" })).toBe(
      "2026년 12월 28일 (월) – 2027년 1월 3일 (일)",
    );
  });
});

describe("copula", () => {
  it("받침에 따라 예요/이에요", () => {
    expect(copula("알고리즘")).toBe("이에요");
    expect(copula("자료구조")).toBe("예요");
    expect(copula("React")).toBe("예요");
  });
});

describe("summarize", () => {
  const base: Analytics = {
    range: { from: "2026-12-14", to: "2026-12-20" },
    previousRange: { from: "2026-12-07", to: "2026-12-13" },
    totals: { minutes: 750, studyDays: 5, count: 7 },
    previous: null,
    daily: [],
    byCategory: [
      {
        category: { id: "a", name: "React", color: "sky" },
        minutes: 300,
        ratio: 0.4,
        count: 3,
      },
      { category: null, minutes: 450, ratio: 0.6, count: 4 },
    ],
  };

  it("기간·일수·시간과 가장 많이 공부한 분야", () => {
    expect(
      summarize("week", {
        ...base,
        byCategory: [base.byCategory[0], base.byCategory[1]].reverse(),
      }),
    ).toBe(
      "이번 주 5일 동안 12시간 30분 공부했어요. 가장 많이 공부한 분야는 미분류(7시간 30분)예요.",
    );
    expect(
      summarize("month", { ...base, byCategory: [base.byCategory[0]] }),
    ).toBe(
      "이번 달 5일 동안 12시간 30분 공부했어요. 가장 많이 공부한 분야는 React(5시간)예요.",
    );
  });

  it("학습 시간이 0이면 기록 수로 말한다", () => {
    expect(
      summarize("custom", {
        ...base,
        totals: { minutes: 0, studyDays: 2, count: 3 },
        byCategory: [{ category: null, minutes: 0, ratio: 0, count: 3 }],
      }),
    ).toBe("이 기간 2일 동안 기록 3개를 남겼어요.");
  });
});
