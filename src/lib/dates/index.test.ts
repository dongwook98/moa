import { describe, expect, it } from "vitest";
import {
  addDays,
  APP_TIMEZONE,
  daysBetween,
  dbDateToISODate,
  endOfMonth,
  isISODate,
  isoDateToDbDate,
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
