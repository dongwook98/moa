import { describe, expect, it } from "vitest";
import {
  addDays,
  addMonths,
  APP_TIMEZONE,
  daysBetween,
  dbDateToISODate,
  endOfMonth,
  isISODate,
  isISOMonth,
  isoDateToDbDate,
  monthGrid,
  monthInTimeZone,
  monthRange,
  startOfMonth,
  startOfWeek,
  toISODateInTimeZone,
  todayInTimeZone,
} from ".";

describe("todayInTimeZone", () => {
  it("KST 자정 직전은 전날", () => {
    // 2026-12-10 23:59:59 KST
    expect(
      todayInTimeZone(APP_TIMEZONE, new Date("2026-12-10T14:59:59.000Z")),
    ).toBe("2026-12-10");
  });

  it("KST 자정이 지나면 UTC로는 전날이어도 다음 날", () => {
    // 2026-12-11 00:00:00 KST = 2026-12-10 15:00 UTC
    expect(
      todayInTimeZone(APP_TIMEZONE, new Date("2026-12-10T15:00:00.000Z")),
    ).toBe("2026-12-11");
  });

  it("연도 경계", () => {
    expect(
      toISODateInTimeZone(new Date("2026-12-31T15:00:00.000Z"), APP_TIMEZONE),
    ).toBe("2027-01-01");
  });

  it("다른 시간대도 인자로 계산", () => {
    expect(
      toISODateInTimeZone(new Date("2026-12-10T15:00:00.000Z"), "UTC"),
    ).toBe("2026-12-10");
  });
});

describe("달력 날짜 계산", () => {
  it("isISODate는 실제 존재하는 YYYY-MM-DD만 통과시킨다", () => {
    expect(isISODate("2026-12-11")).toBe(true);
    expect(isISODate("2028-02-29")).toBe(true);
    expect(isISODate("2026-02-29")).toBe(false);
    expect(isISODate("2026-13-01")).toBe(false);
    expect(isISODate("2026-1-1")).toBe(false);
    expect(isISODate("2026-12-11T00:00:00Z")).toBe(false);
  });

  it("addDays는 월·연도 경계를 넘는다", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-11", 14)).toBe("2026-12-25");
  });

  it("daysBetween은 뒤 날짜 - 앞 날짜의 일수", () => {
    expect(daysBetween("2026-12-08", "2026-12-11")).toBe(3);
    expect(daysBetween("2026-12-11", "2026-12-08")).toBe(-3);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
  });

  it("DB DATE 값과 ISODate를 시간대 영향 없이 오간다", () => {
    const value = isoDateToDbDate("2026-12-11");
    expect(value.toISOString()).toBe("2026-12-11T00:00:00.000Z");
    expect(dbDateToISODate(value)).toBe("2026-12-11");
  });
});

describe("월 계산", () => {
  it("isISOMonth는 YYYY-MM(01~12)만 통과시킨다", () => {
    expect(isISOMonth("2026-12")).toBe(true);
    expect(isISOMonth("2026-01")).toBe(true);
    expect(isISOMonth("2026-13")).toBe(false);
    expect(isISOMonth("2026-00")).toBe(false);
    expect(isISOMonth("2026-1")).toBe(false);
    expect(isISOMonth("2026-12-01")).toBe(false);
  });

  it("monthInTimeZone은 KST 기준 이번 달", () => {
    // 2026-12-01 00:00 KST = 2026-11-30 15:00 UTC
    expect(
      monthInTimeZone(APP_TIMEZONE, new Date("2026-11-30T15:00:00.000Z")),
    ).toBe("2026-12");
    expect(
      monthInTimeZone(APP_TIMEZONE, new Date("2026-11-30T14:59:59.000Z")),
    ).toBe("2026-11");
  });

  it("addMonths는 연도 경계를 넘는다", () => {
    expect(addMonths("2026-12", 1)).toBe("2027-01");
    expect(addMonths("2027-01", -1)).toBe("2026-12");
    expect(addMonths("2026-05", 12)).toBe("2027-05");
  });

  it("monthRange는 첫날과 마지막 날(윤년 포함)", () => {
    expect(monthRange("2026-12")).toEqual({
      first: "2026-12-01",
      last: "2026-12-31",
    });
    expect(monthRange("2026-02").last).toBe("2026-02-28");
    expect(monthRange("2028-02").last).toBe("2028-02-29");
    expect(monthRange("2100-02").last).toBe("2100-02-28");
    expect(monthRange("2000-02").last).toBe("2000-02-29");
    expect(monthRange("2026-04").last).toBe("2026-04-30");
  });

  it("monthGrid는 월요일 시작 주 단위, 다른 달 칸은 null", () => {
    // 2026-12-01은 화요일
    const weeks = monthGrid("2026-12");
    expect(weeks).toHaveLength(5);
    expect(weeks[0]).toEqual([
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
    ]);
    expect(weeks[4]).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      null,
      null,
      null,
    ]);
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it("monthGrid: 월요일에 시작하는 평년 2월은 4주", () => {
    // 2027-02-01은 월요일, 28일
    const weeks = monthGrid("2027-02");
    expect(weeks).toHaveLength(4);
    expect(weeks[0][0]).toBe("2027-02-01");
    expect(weeks[3][6]).toBe("2027-02-28");
  });

  it("monthGrid: 윤년 2월은 29일까지", () => {
    const days = monthGrid("2028-02").flat().filter(Boolean);
    expect(days).toHaveLength(29);
    expect(days.at(-1)).toBe("2028-02-29");
  });

  it("monthGrid: 일요일에 시작하는 달은 첫 주 6칸이 빈칸", () => {
    // 2026-11-01은 일요일
    const weeks = monthGrid("2026-11");
    expect(weeks[0].slice(0, 6)).toEqual([null, null, null, null, null, null]);
    expect(weeks[0][6]).toBe("2026-11-01");
    expect(weeks).toHaveLength(6);
  });
});

describe("주·월 경계", () => {
  it("startOfWeek는 월요일", () => {
    expect(startOfWeek("2026-12-14")).toBe("2026-12-14"); // 월
    expect(startOfWeek("2026-12-15")).toBe("2026-12-14"); // 화
    expect(startOfWeek("2026-12-20")).toBe("2026-12-14"); // 일
    expect(startOfWeek("2027-01-01")).toBe("2026-12-28"); // 연도 경계
  });

  it("startOfMonth·endOfMonth", () => {
    expect(startOfMonth("2026-12-15")).toBe("2026-12-01");
    expect(endOfMonth("2026-12-15")).toBe("2026-12-31");
    expect(endOfMonth("2026-11-30")).toBe("2026-11-30");
    expect(endOfMonth("2026-02-10")).toBe("2026-02-28");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
  });
});
