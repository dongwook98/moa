import { describe, expect, it } from "vitest";
import { APP_TIMEZONE, toISODateInTimeZone, todayInTimeZone } from ".";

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
