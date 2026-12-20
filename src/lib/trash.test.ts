import { describe, expect, it } from "vitest";

import { APP_TIMEZONE } from "@/lib/dates";

import {
  startOfDayInTimeZone,
  trashDaysLeft,
  trashPurgeBefore,
  TRASH_RETENTION_DAYS,
} from "./trash";

const kst = (iso: string) => new Date(`${iso}+09:00`);

describe("trashDaysLeft", () => {
  it("삭제한 날은 30일 남음", () => {
    expect(
      trashDaysLeft(
        kst("2026-12-10T10:00:00"),
        APP_TIMEZONE,
        kst("2026-12-10T23:59:59"),
      ),
    ).toBe(TRASH_RETENTION_DAYS);
  });

  it("시각이 아니라 KST 날짜 차이로 센다: 23:59 삭제 → 00:00은 29일 남음", () => {
    expect(
      trashDaysLeft(
        kst("2026-12-10T23:59:59"),
        APP_TIMEZONE,
        kst("2026-12-11T00:00:00"),
      ),
    ).toBe(29);
  });

  it("UTC로는 전날이어도 KST 날짜로 센다", () => {
    // 2026-12-11 00:30 KST = 2026-12-10 15:30 UTC
    expect(
      trashDaysLeft(
        new Date("2026-12-10T15:30:00.000Z"),
        APP_TIMEZONE,
        new Date("2026-12-11T14:00:00.000Z"), // 12-11 23:00 KST
      ),
    ).toBe(30);
  });

  it("30일째는 0일 남음(오늘 삭제 예정), 31일째는 음수", () => {
    const deleted = kst("2026-11-01T09:00:00");
    expect(
      trashDaysLeft(deleted, APP_TIMEZONE, kst("2026-12-01T08:00:00")),
    ).toBe(0);
    expect(
      trashDaysLeft(deleted, APP_TIMEZONE, kst("2026-12-02T00:00:00")),
    ).toBe(-1);
  });

  it("월 경계를 넘어도 달력 날짜로 센다", () => {
    expect(
      trashDaysLeft(
        kst("2026-12-25T12:00:00"),
        APP_TIMEZONE,
        kst("2027-01-05T12:00:00"),
      ),
    ).toBe(19);
  });
});

describe("startOfDayInTimeZone", () => {
  it("KST 날짜의 시작은 전날 15:00 UTC", () => {
    expect(startOfDayInTimeZone("2026-12-11", APP_TIMEZONE).toISOString()).toBe(
      "2026-12-10T15:00:00.000Z",
    );
  });

  it("UTC는 그대로", () => {
    expect(startOfDayInTimeZone("2026-12-11", "UTC").toISOString()).toBe(
      "2026-12-11T00:00:00.000Z",
    );
  });
});

describe("trashPurgeBefore", () => {
  it("이 시각보다 먼저 삭제한 기록만 정리 대상(남은 일수 < 0)", () => {
    // 오늘 2026-12-02 KST → 기준 날짜 11-02 → 11-01 삭제분부터 정리
    const before = trashPurgeBefore(APP_TIMEZONE, kst("2026-12-02T04:00:00"));
    expect(before.toISOString()).toBe(kst("2026-11-02T00:00:00").toISOString());
    // 11-01 23:59:59 KST 삭제 → 정리, 11-02 00:00:00 KST 삭제 → 유지
    expect(kst("2026-11-01T23:59:59").getTime() < before.getTime()).toBe(true);
    expect(kst("2026-11-02T00:00:00").getTime() < before.getTime()).toBe(false);
  });

  it("정리 기준과 남은 일수가 일치한다", () => {
    const now = kst("2026-12-02T04:00:00");
    const before = trashPurgeBefore(APP_TIMEZONE, now);
    for (const deleted of [
      kst("2026-11-01T00:00:00"),
      kst("2026-11-01T23:59:59"),
      kst("2026-11-02T00:00:00"),
      kst("2026-11-15T12:00:00"),
    ]) {
      expect(deleted < before).toBe(
        trashDaysLeft(deleted, APP_TIMEZONE, now) < 0,
      );
    }
  });

  it("월·연도 경계", () => {
    const before = trashPurgeBefore(APP_TIMEZONE, kst("2027-01-15T04:00:00"));
    expect(before.toISOString()).toBe(kst("2026-12-16T00:00:00").toISOString());
  });
});
