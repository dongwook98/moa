import { describe, expect, it } from "vitest";

import { calendarHref, parseCalendarParams } from "./params";

const NOW_MONTH = "2026-12";

describe("parseCalendarParams", () => {
  it("month가 없거나 잘못되면 이번 달", () => {
    expect(parseCalendarParams({}, NOW_MONTH)).toEqual({
      month: "2026-12",
      date: null,
    });
    expect(parseCalendarParams({ month: "2026-13" }, NOW_MONTH).month).toBe(
      "2026-12",
    );
  });

  it("month와 그 달의 date를 읽는다", () => {
    expect(
      parseCalendarParams({ month: "2028-02", date: "2028-02-29" }, NOW_MONTH),
    ).toEqual({ month: "2028-02", date: "2028-02-29" });
  });

  it("없는 날짜나 다른 달의 date는 선택하지 않는다", () => {
    expect(
      parseCalendarParams({ month: "2026-02", date: "2026-02-29" }, NOW_MONTH)
        .date,
    ).toBeNull();
    expect(
      parseCalendarParams({ month: "2026-12", date: "2026-11-30" }, NOW_MONTH)
        .date,
    ).toBeNull();
  });

  it("month가 잘못되면 이번 달 안의 date만 살린다", () => {
    expect(
      parseCalendarParams({ month: "x", date: "2026-12-11" }, NOW_MONTH),
    ).toEqual({ month: "2026-12", date: "2026-12-11" });
  });
});

describe("calendarHref", () => {
  it("month만, 또는 month와 date", () => {
    expect(calendarHref("2026-12")).toBe("/calendar?month=2026-12");
    expect(calendarHref("2026-12", "2026-12-11")).toBe(
      "/calendar?month=2026-12&date=2026-12-11",
    );
  });
});
