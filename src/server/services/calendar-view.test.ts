import { describe, expect, it } from "vitest";

import { isoDateToDbDate } from "@/lib/dates";
import type { CalendarJournalRow } from "@/server/repositories/calendar-repository";

import { toCalendarMonth } from "./calendar-view";

function row(
  date: string,
  durationMinutes: number | null = 30,
  color: string | null = "sage",
): CalendarJournalRow {
  return {
    studyDate: isoDateToDbDate(date),
    durationMinutes,
    category: color === null ? null : { color },
  };
}

describe("toCalendarMonth", () => {
  it("기록이 없으면 빈 days", () => {
    expect(toCalendarMonth("2026-12", [])).toEqual({
      month: "2026-12",
      days: [],
    });
  });

  it("날짜별로 개수와 학습 시간 합계를 묶는다(미입력은 합계에서 제외)", () => {
    const result = toCalendarMonth("2026-12", [
      row("2026-12-01", 30),
      row("2026-12-01", null),
      row("2026-12-01", 45),
      row("2026-12-11", null),
    ]);
    expect(result.days).toEqual([
      {
        date: "2026-12-01",
        count: 3,
        totalMinutes: 75,
        categoryColors: ["sage", "sage", "sage"],
      },
      {
        date: "2026-12-11",
        count: 1,
        totalMinutes: 0,
        categoryColors: ["sage"],
      },
    ]);
  });

  it("분야 색은 기록 순서대로 최대 3개, 미분류는 none", () => {
    const result = toCalendarMonth("2026-12", [
      row("2026-12-11", 10, "peach"),
      row("2026-12-11", 10, null),
      row("2026-12-11", 10, "sky"),
      row("2026-12-11", 10, "rose"),
    ]);
    expect(result.days).toEqual([
      {
        date: "2026-12-11",
        count: 4,
        totalMinutes: 40,
        categoryColors: ["peach", "none", "sky"],
      },
    ]);
  });
});
